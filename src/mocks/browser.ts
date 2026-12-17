import { setTransport } from '@/services/api/client';
import { env } from '@/app/config/env';
import { createMockServer } from './server';
import { readScenario } from './scenario';

/** Route every API request to the in-process mock server (VITE_API_MODE=mock). */
export function startMockServer(): void {
  const hash = import.meta.env.VITE_MOCK_ACCOUNT_HASH;
  const server = createMockServer({
    latencyMs: env.mockLatencyMs,
    scenario: readScenario(),
    ...(hash ? { auth: { email: 'kate@kii.com', passwordHash: hash } } : {}),
  });
  setTransport(server.fetch);
}
