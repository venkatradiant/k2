// App-level behaviour: shell, navigation, command palette, loading/empty/error
// states, and an automated accessibility scan of every page (axe-core in jsdom
// cannot check colour contrast; Playwright covers that in a real browser).
import { screen, waitFor, within } from '@testing-library/react';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { findHeading, renderApp } from '@/test/renderApp';

async function expectNoAxeViolations(container: HTMLElement) {
  const results = await axe.run(container, {
    rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
  });
  const summary = results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
  expect(summary).toEqual([]);
}

describe('app shell', () => {
  it('redirects / to the Control Center and shows nav counts', async () => {
    const { router } = renderApp('/');
    expect(await findHeading(/Good (morning|afternoon|evening), Kate/)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/control-center');
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(await within(nav).findByRole('link', { name: /Alerts.*5 new/ })).toBeInTheDocument();
    expect(document.title).toBe('Control Center · KII Consulting.Inc');
  });

  it('opens the command palette with Ctrl+K and jumps to a case', async () => {
    const { user, router } = renderApp('/control-center');
    await findHeading(/Kate/);
    await user.keyboard('{Control>}k{/Control}');
    const palette = await screen.findByRole('dialog', { name: 'Search and jump to' });
    await user.type(within(palette).getByRole('combobox'), 'Elena Reyes Identity');
    await user.keyboard('{Enter}');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/cases/case-r');
    });
  });

  it('marks notifications read and follows their link', async () => {
    const { user, router, server } = renderApp('/control-center');
    await findHeading(/Kate/);
    await user.click(await screen.findByRole('button', { name: /Notifications, \d+ unread/ }));
    await user.click(await screen.findByRole('button', { name: /New Equifax alert/ }));
    await waitFor(() => {
      expect(router.state.location.search).toBe('?open=alert-w');
    });
    expect(server.db.notifications.find((n) => n.id === 'notif-kii-alert')?.read).toBe(true);
  });

  it('shows the 404 page for unknown URLs', async () => {
    renderApp('/does-not-exist');
    expect(await findHeading('This page doesn’t exist')).toBeInTheDocument();
  });
});

describe('data states', () => {
  it('shows an error with retry when the server fails', async () => {
    renderApp('/cases', { scenario: 'error' });
    await findHeading('Cases');
    expect(await screen.findByRole('alert')).toHaveTextContent('The server could not load this data (simulated).');
    expect(screen.getByRole('button', { name: /Try again/ })).toBeInTheDocument();
  });

  it('shows empty states when there is no data', async () => {
    renderApp('/cases', { scenario: 'empty' });
    expect(await screen.findByText('No cases yet')).toBeInTheDocument();
  });

  it('shows loading placeholders while data is on its way', async () => {
    renderApp('/tasks', { latencyMs: 300 });
    expect(await screen.findByRole('status')).toHaveTextContent(/Loading/);
    expect(await findHeading('Tasks')).toBeInTheDocument();
  });
});

describe('accessibility (axe)', () => {
  const pages: [string, string | RegExp][] = [
    ['/sign-in', 'KII Consulting.Inc'],
    ['/control-center', /Kate/],
    ['/alerts', 'Alerts'],
    ['/cases', 'Cases'],
    ['/cases/case-r', 'Identity Theft Remediation'],
    ['/clients', 'Clients'],
    ['/tasks', 'Tasks'],
    ['/onboarding', 'Onboarding'],
    ['/analytics', 'Analytics'],
    ['/audit', 'Audit log'],
    ['/connectors', 'Connectors'],
    ['/templates', 'Templates'],
    ['/settings', 'Settings'],
    ['/ai', 'Ask Atlas'],
  ];
  it.each(pages)('%s has no detectable violations', async (path, heading) => {
    const { container } = renderApp(path, { signedIn: path !== '/sign-in' });
    await findHeading(heading);
    // Let data-driven sections finish rendering.
    await waitFor(() => {
      expect(screen.queryAllByRole('status').filter((s) => s.textContent.includes('Loading'))).toHaveLength(0);
    });
    await expectNoAxeViolations(container);
  });

  it('dialogs have no detectable violations', async () => {
    const { baseElement } = renderApp('/clients?new=1');
    await screen.findByRole('dialog', { name: 'New client intake' });
    await expectNoAxeViolations(baseElement);
  });
});
