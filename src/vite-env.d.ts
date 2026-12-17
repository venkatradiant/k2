/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_MODE?: 'mock' | 'http';
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_MOCK_LATENCY_MS?: string;
  readonly VITE_ROUTER?: 'browser' | 'hash';
  /** Test-only: overrides the sign-in password hash in the mock server. */
  readonly VITE_MOCK_ACCOUNT_HASH?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
