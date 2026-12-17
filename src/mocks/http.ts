// Minimal request router and response helpers for the in-process mock server.
import type { z } from 'zod';
import { DomainError } from '@/domain/cases';
import type { User } from '@/types/domain';
import type { MockDb } from './db';

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

export interface HandlerContext {
  db: MockDb;
  now: Date;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  /** The signed-in user; null only on public routes. */
  actor: User | null;
}

export interface HandlerResult {
  status?: number;
  body?: unknown;
}

type Handler = (ctx: HandlerContext) => HandlerResult | Promise<HandlerResult>;
type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface Route {
  method: Method;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
  isPublic: boolean;
}

export class Router {
  private routes: Route[] = [];

  on(method: Method, path: string, handler: Handler, opts: { public?: boolean } = {}): this {
    const keys: string[] = [];
    const pattern = new RegExp(
      `^${path.replace(/:(\w+)/g, (_, key: string) => {
        keys.push(key);
        return '([^/]+)';
      })}$`,
    );
    this.routes.push({ method, pattern, keys, handler, isPublic: opts.public === true });
    return this;
  }

  match(method: string, path: string) {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const m = route.pattern.exec(path);
      if (!m) continue;
      const params: Record<string, string> = {};
      route.keys.forEach((k, i) => {
        params[k] = decodeURIComponent(m[i + 1] ?? '');
      });
      return { route, params };
    }
    return null;
  }
}

export const ok = (data: unknown, status = 200): HandlerResult => ({ status, body: { data } });
export const okList = (data: readonly unknown[]): HandlerResult => ({
  status: 200,
  body: { data, meta: { total: data.length } },
});

export function parseBody<S extends z.ZodType>(schema: S, body: unknown): z.output<S> {
  const result = schema.safeParse(body ?? {});
  if (!result.success)
    throw new HttpError(422, 'VALIDATION_ERROR', 'Some fields are missing or invalid.', result.error.issues);
  return result.data;
}

export function notFound(what: string): never {
  throw new HttpError(404, 'NOT_FOUND', `${what} not found.`);
}

export function requireActor(ctx: HandlerContext): User {
  if (!ctx.actor) throw new HttpError(401, 'UNAUTHORIZED', 'Please sign in again.');
  return ctx.actor;
}

/** Turn anything a handler throws into an HTTP error response body. */
export function toErrorResult(error: unknown): HandlerResult {
  if (error instanceof HttpError)
    return {
      status: error.status,
      body: {
        error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) },
      },
    };
  if (error instanceof DomainError)
    return { status: 409, body: { error: { code: error.code, message: error.message } } };
  console.error('Mock server error', error);
  return { status: 500, body: { error: { code: 'INTERNAL', message: 'Something went wrong on the server.' } } };
}
