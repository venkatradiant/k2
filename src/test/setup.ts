import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Node 25 ships its own (unconfigured) localStorage global, which shadows jsdom's.
// Give tests a working in-memory Storage whenever the global one is unusable.
function memoryStorage(): Storage {
  let items = new Map<string, string>();
  return {
    get length() {
      return items.size;
    },
    clear: () => {
      items = new Map();
    },
    getItem: (k) => items.get(k) ?? null,
    key: (i) => [...items.keys()][i] ?? null,
    removeItem: (k) => {
      items.delete(k);
    },
    setItem: (k, v) => {
      items.set(k, v);
    },
  };
}
for (const name of ['localStorage', 'sessionStorage'] as const) {
  const current = (globalThis as Record<string, unknown>)[name] as Partial<Storage> | undefined;
  if (typeof current?.clear !== 'function') {
    const storage = memoryStorage();
    Object.defineProperty(globalThis, name, { value: storage, configurable: true, writable: true });
    Object.defineProperty(window, name, { value: storage, configurable: true, writable: true });
  }
}

// Lazy pages load on first visit; give async queries room.
configure({ asyncUtilTimeout: 5000 });

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  localStorage.clear();
});

// jsdom gaps used by Radix primitives and the layout. Plain functions (not vi.fn)
// so `restoreMocks` between tests doesn't wipe them.
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;

// React Router's data router creates Requests with jsdom's AbortSignal, which
// Node's Request rejects. Drop the signal in tests (navigation still works).
const NodeRequest = globalThis.Request;
globalThis.Request = class extends NodeRequest {
  constructor(input: RequestInfo | URL, init?: RequestInit) {
    if (init?.signal) {
      const { signal: _signal, ...rest } = init;
      super(input, rest);
    } else super(input, init);
  }
};

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => undefined;
Element.prototype.hasPointerCapture ??= () => false;
Element.prototype.setPointerCapture ??= () => undefined;
// axe-core probes canvas for icon fonts; jsdom has no canvas.
HTMLCanvasElement.prototype.getContext = () => null;
Element.prototype.releasePointerCapture ??= () => undefined;
window.HTMLElement.prototype.scrollTo ??= () => undefined;
