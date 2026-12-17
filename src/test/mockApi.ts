import { setTransport } from '@/services/api/client';
import { setSessionToken } from '@/services/api/session';
import { createMockServer, type MockServerOptions } from '@/mocks/server';
import { tokenFor } from '@/mocks/handlers';
import { sha256Hex } from '@/utils/sha256';

/** Known password for tests only. The real account's password is never in the repo. */
export const TEST_PASSWORD = 'correct horse battery staple';
export const TEST_EMAIL = 'kate@kii.com';
export const TEST_AUTH = { email: TEST_EMAIL, passwordHash: sha256Hex(`${TEST_EMAIL}:${TEST_PASSWORD}`) };

/** Wire the API client to a fresh mock server; optionally start signed in as Kate. */
export function setupMockApi(options: MockServerOptions & { signedIn?: boolean } = {}) {
  const { signedIn = true, ...rest } = options;
  const server = createMockServer({ auth: TEST_AUTH, ...rest });
  setTransport(server.fetch);
  setSessionToken(signedIn ? tokenFor({ id: 'user-1' }) : null);
  return server;
}
