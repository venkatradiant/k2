/**
 * Test-only sign-in for local development and E2E runs. The mock server uses
 * this hash when VITE_MOCK_ACCOUNT_HASH is set; the real account's password is
 * never stored in the repository (only its hash, in src/data/fixtures).
 */
export const TEST_ACCOUNT = {
  email: 'kate@kii.com',
  password: 'kii-e2e-test-password',
} as const;
