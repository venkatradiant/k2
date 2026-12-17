import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { AppProviders } from '@/app/providers/AppProviders';
import { createQueryClient } from '@/app/providers/queryClient';
import { routes } from '@/app/router/routes';
import type { MockServerOptions } from '@/mocks/server';
import { setupMockApi } from './mockApi';

/**
 * Render the real app (providers, router, lazy pages) at a URL, backed by a
 * fresh in-memory mock server. Returns the server so tests can inspect data.
 */
export function renderApp(path: string, options: MockServerOptions & { signedIn?: boolean } = {}) {
  const server = setupMockApi(options);
  const queryClient = createQueryClient();
  queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  const utils = render(
    <AppProviders queryClient={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>,
  );
  return { ...utils, user, router, server };
}

/** Wait for a page's h1. Lazy pages and data take a moment in tests too. */
export const findHeading = (name: string | RegExp) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: 4000 });
