/**
 * The single HTTP boundary. Every request goes through `request()`, which
 * attaches the session, handles cancellation and errors, and validates the
 * response with a Zod schema before anything reaches the UI.
 */
import { z } from 'zod';
import { env } from '@/app/config/env';
import { getSessionToken } from './session';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

let transport: FetchLike = (input, init) => fetch(input, init);

/** Swap the transport (the mock server in mock mode, a stub in tests). */
export function setTransport(next: FetchLike): void {
  transport = next;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isNotFound() {
    return this.status === 404;
  }
}

const errorEnvelope = z.object({
  error: z.object({ code: z.string(), message: z.string(), details: z.unknown().optional() }),
});

type Listener = (error: ApiError) => void;
const unauthorizedListeners = new Set<Listener>();
/** Notified when any request comes back 401, so the app can end the session. */
export function onUnauthorized(listener: Listener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

export async function request<S extends z.ZodType>(
  path: string,
  schema: S,
  options: RequestOptions = {},
): Promise<z.output<S>> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = getSessionToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  let response: Response;
  try {
    response = await transport(`${env.apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
      ...(options.signal ? { signal: options.signal } : {}),
      credentials: 'same-origin',
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server. Check your connection and try again.', cause);
  }

  const payload: unknown = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const parsed = errorEnvelope.safeParse(payload);
    const error = parsed.success
      ? new ApiError(response.status, parsed.data.error.code, parsed.data.error.message, parsed.data.error.details)
      : new ApiError(response.status, 'HTTP_ERROR', `Request failed (${response.status}).`);
    if (error.isUnauthorized)
      unauthorizedListeners.forEach((l) => {
        l(error);
      });
    throw error;
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    console.error(`Response for ${path} did not match its contract`, z.treeifyError(parsed.error));
    throw new ApiError(
      response.status,
      'CONTRACT_MISMATCH',
      'The server sent data in an unexpected format.',
      parsed.error.issues,
    );
  }
  return parsed.data;
}

/** `{ data: T }` */
export const envelope = <T>(data: z.ZodType<T>) => z.object({ data }) as unknown as z.ZodType<{ data: T }>;
/** `{ data: T[], meta: { total } }` */
export const listEnvelope = <T>(item: z.ZodType<T>) =>
  z.object({ data: z.array(item), meta: z.object({ total: z.number().int().nonnegative() }) }) as unknown as z.ZodType<{
    data: T[];
    meta: { total: number };
  }>;

/** A user-facing message for any error thrown by a request. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return 'Something went wrong. Please try again.';
}
