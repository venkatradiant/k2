import { useState } from 'react';
import { createBrowserRouter, createHashRouter, RouterProvider } from 'react-router';
import { env } from '@/app/config/env';
import { AppProviders } from '@/app/providers/AppProviders';
import { routes } from '@/app/router/routes';

// Hash URLs work on any static host (and from a file opened on disk); browser
// URLs need the host to rewrite unknown paths to index.html.
const createRouter = env.router === 'hash' ? createHashRouter : createBrowserRouter;

export function App() {
  const [router] = useState(() => createRouter(routes));
  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
}
