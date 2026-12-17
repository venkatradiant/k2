// Mock scenarios let anyone (and the E2E tests) see the loading, empty and
// error states: open the app with ?scenario=empty|error|slow. The choice is
// kept for the tab; ?scenario=default clears it.
export const SCENARIOS = ['default', 'empty', 'error', 'slow'] as const;
export type Scenario = (typeof SCENARIOS)[number];

const KEY = 'kii.mock.scenario';
const isScenario = (v: string | null): v is Scenario => v !== null && (SCENARIOS as readonly string[]).includes(v);

export function readScenario(search: string = window.location.search, hash: string = window.location.hash): Scenario {
  const fromUrl =
    new URLSearchParams(search).get('scenario') ?? new URLSearchParams(hash.split('?')[1] ?? '').get('scenario');
  try {
    if (isScenario(fromUrl)) {
      if (fromUrl === 'default') sessionStorage.removeItem(KEY);
      else sessionStorage.setItem(KEY, fromUrl);
      return fromUrl;
    }
    const stored = sessionStorage.getItem(KEY);
    return isScenario(stored) ? stored : 'default';
  } catch {
    return isScenario(fromUrl) ? fromUrl : 'default';
  }
}
