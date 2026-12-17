/**
 * In-process mock server with the same signature as `fetch`. Requests are
 * serialised to JSON and back, so the client's contract validation runs
 * exactly as it would against a real backend.
 *
 * Why not MSW: the prototype is shared as a single HTML file opened from disk,
 * and service workers cannot register on file:// URLs.
 */
import type { FetchLike } from '@/services/api/client';
import { createDb, type MockDb } from './db';
import { DEFAULT_AUTH, createRouter, userForToken, type AuthConfig } from './handlers';
import { toErrorResult } from './http';
import type { Scenario } from './scenario';

export interface MockServerOptions {
  latencyMs?: number;
  scenario?: Scenario;
  auth?: AuthConfig;
  /** Fixed clock for tests; defaults to the real time of each request. */
  now?: () => Date;
  db?: MockDb;
}

export interface MockServer {
  fetch: FetchLike;
  db: MockDb;
  reset: () => void;
}

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

const wait = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    if (ms <= 0) {
      resolve();
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener('abort', () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    });
  });

export function createMockServer(options: MockServerOptions = {}): MockServer {
  const scenario = options.scenario ?? 'default';
  const clock = options.now ?? (() => new Date());
  const latency = scenario === 'slow' ? 2500 : (options.latencyMs ?? 0);
  const router = createRouter(options.auth ?? DEFAULT_AUTH);
  const server: MockServer = {
    db: options.db ?? createDb(scenario === 'empty' ? 'empty' : 'seed', clock()),
    reset: () => {
      server.db = createDb(scenario === 'empty' ? 'empty' : 'seed', clock());
    },
    fetch: async (input, init = {}) => {
      const url = new URL(input, 'http://mock.local');
      const path = url.pathname.replace(/^.*?\/api(?=\/)/, '');
      const method = (init.method ?? 'GET').toUpperCase();
      await wait(latency, init.signal);

      const match = router.match(method, path);
      if (!match) return json(404, { error: { code: 'NOT_FOUND', message: `No route for ${method} ${path}` } });

      const headers = new Headers(init.headers);
      const token = headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? null;
      const actor = userForToken(server.db, token);
      if (!match.route.isPublic && !actor)
        return json(401, { error: { code: 'UNAUTHORIZED', message: 'Your session has ended. Please sign in again.' } });

      if (scenario === 'error' && method === 'GET' && !path.startsWith('/auth'))
        return json(500, {
          error: { code: 'SIMULATED_FAILURE', message: 'The server could not load this data (simulated).' },
        });

      try {
        const body: unknown = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
        const result = await match.route.handler({
          db: server.db,
          now: clock(),
          params: match.params,
          query: url.searchParams,
          body,
          actor,
        });
        return json(result.status ?? 200, result.body);
      } catch (error) {
        const result = toErrorResult(error);
        return json(result.status ?? 500, result.body);
      }
    },
  };
  return server;
}
