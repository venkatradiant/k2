import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { readScenario } from '@/mocks/scenario';
import { ApiError, errorMessage, onUnauthorized, request, setTransport } from './client';
import { getSessionToken, setSessionToken } from './session';

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const schema = z.object({ data: z.object({ n: z.number() }) });

describe('request()', () => {
  it('sends the session token and JSON body, and parses the response', async () => {
    const transport = vi.fn().mockResolvedValue(json(200, { data: { n: 1 } }));
    setTransport(transport);
    setSessionToken('tok');
    await expect(request('/x', schema, { method: 'POST', body: { a: 1 } })).resolves.toEqual({ data: { n: 1 } });
    const [url, init] = transport.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/x');
    expect(init.headers).toMatchObject({ Authorization: 'Bearer tok', 'Content-Type': 'application/json' });
    expect(init.body).toBe('{"a":1}');
  });

  it('turns transport failures into a friendly network error', async () => {
    setTransport(() => Promise.reject(new TypeError('Failed to fetch')));
    const error = await request('/x', schema).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 0, code: 'NETWORK_ERROR' });
    expect(errorMessage(error)).toMatch(/connection/);
  });

  it('passes cancellations through untouched', async () => {
    setTransport(() => Promise.reject(new DOMException('Aborted', 'AbortError')));
    await expect(request('/x', schema)).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('rejects responses that break the contract', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    setTransport(() => Promise.resolve(json(200, { data: { n: 'one' } })));
    await expect(request('/x', schema)).rejects.toMatchObject({ code: 'CONTRACT_MISMATCH' });
    expect(spy).toHaveBeenCalled();
  });

  it('reads error envelopes and falls back for unknown error bodies', async () => {
    setTransport(() => Promise.resolve(json(409, { error: { code: 'LAST_STEP', message: 'Already done.' } })));
    await expect(request('/x', schema)).rejects.toMatchObject({
      status: 409,
      code: 'LAST_STEP',
      message: 'Already done.',
    });
    setTransport(() => Promise.resolve(new Response('oops', { status: 502 })));
    await expect(request('/x', schema)).rejects.toMatchObject({ status: 502, code: 'HTTP_ERROR' });
    expect(errorMessage(new Error('x'))).toBe('Something went wrong. Please try again.');
  });

  it('notifies listeners on 401 so the session can end', async () => {
    const listener = vi.fn();
    const off = onUnauthorized(listener);
    setTransport(() => Promise.resolve(json(401, { error: { code: 'UNAUTHORIZED', message: 'Sign in again.' } })));
    const error = await request('/x', schema).catch((e: unknown) => e);
    expect((error as ApiError).isUnauthorized).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('session storage', () => {
  it('stores and clears the token', () => {
    setSessionToken('abc');
    expect(getSessionToken()).toBe('abc');
    setSessionToken(null);
    expect(getSessionToken()).toBeNull();
  });
});

describe('mock scenarios', () => {
  it('reads ?scenario= and remembers it for the tab', () => {
    expect(readScenario('?scenario=empty', '')).toBe('empty');
    expect(readScenario('', '')).toBe('empty');
    expect(readScenario('', '#/cases?scenario=error')).toBe('error');
    expect(readScenario('?scenario=default', '')).toBe('default');
    expect(readScenario('', '')).toBe('default');
    expect(readScenario('?scenario=bogus', '')).toBe('default');
  });
});
