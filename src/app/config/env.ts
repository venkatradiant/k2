/**
 * Centralised, validated environment configuration. Every VITE_ variable is
 * public (compiled into the bundle), so nothing secret may live here.
 */
import { z } from 'zod';
import '@/data/schemas/zodConfig';

const envSchema = z.object({
  VITE_API_MODE: z.enum(['mock', 'http']).default('mock'),
  VITE_API_BASE_URL: z.string().min(1).default('/api'),
  VITE_MOCK_LATENCY_MS: z.coerce.number().int().min(0).max(10_000).default(250),
  VITE_ROUTER: z.enum(['browser', 'hash']).default('browser'),
});

const parsed = envSchema.safeParse(import.meta.env);
if (!parsed.success) {
  console.error('Invalid environment configuration', z.treeifyError(parsed.error));
}
const values = parsed.success ? parsed.data : envSchema.parse({});

export const env = {
  apiMode: values.VITE_API_MODE,
  apiBaseUrl: values.VITE_API_BASE_URL.replace(/\/$/, ''),
  mockLatencyMs: import.meta.env.MODE === 'test' ? 0 : values.VITE_MOCK_LATENCY_MS,
  router: values.VITE_ROUTER,
  isProd: import.meta.env.PROD,
  appName: 'KII Consulting.Inc',
} as const;
