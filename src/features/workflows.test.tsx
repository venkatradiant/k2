// Tasks, templates, Ask Atlas, onboarding, analytics, audit log, connectors and settings.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { findHeading, renderApp } from '@/test/renderApp';

describe('Tasks', () => {
  it('opens the overdue view from the URL and completes a task with undo', async () => {
    const { user, server } = renderApp('/tasks?view=overdue');
    await findHeading('Tasks');
    expect(
      within(await screen.findByRole('group', { name: 'Task view' })).getByRole('button', { name: /Overdue/ }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByRole('heading', { name: /Overdue/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mark as done: Submit LPOA/ }));
    await waitFor(() => {
      expect(server.db.tasks.find((t) => t.id === 'task-12')?.status).toBe('Done');
    });
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(server.db.tasks.find((t) => t.id === 'task-12')?.status).toBe('Todo');
    });
  });

  it('creates a task for another role, logged on their behalf', async () => {
    const { user, server } = renderApp('/tasks?new=1');
    const dialog = await screen.findByRole('dialog', { name: 'New task' });
    await user.type(within(dialog).getByRole('textbox', { name: /Title/ }), 'Call the bureau');
    await user.click(within(dialog).getByRole('combobox', { name: /Assign to/ }));
    await user.click(await screen.findByRole('option', { name: /Sarah Chen/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Add task' }));
    await waitFor(() => {
      expect(server.db.tasks[0]).toMatchObject({
        title: 'Call the bureau',
        owner: 'Sarah Chen',
        onBehalfOf: 'Advisor',
      });
    });
  });
});

describe('Templates', () => {
  it('adds, edits and deletes a template', async () => {
    const { user, server } = renderApp('/templates');
    await findHeading('Templates');
    await user.click(screen.getByRole('button', { name: /New template/ }));
    const form = await screen.findByRole('dialog', { name: 'New template' });
    await user.type(within(form).getByRole('textbox', { name: /Name/ }), 'Holiday hours');
    await user.type(within(form).getByRole('textbox', { name: /Subject/ }), 'Our hours for {{{{season}}');
    expect(within(form).getByRole('list', { name: 'Variables' })).toHaveTextContent('season');
    await user.click(within(form).getByRole('button', { name: 'Add template' }));

    const view = await screen.findByRole('dialog', { name: 'Holiday hours' });
    expect(server.db.templates.at(-1)).toMatchObject({
      name: 'Holiday hours',
      variables: ['season', 'clientName', 'consultantName'],
    });
    await user.click(within(view).getByRole('button', { name: /Edit/ }));
    const edit = await screen.findByRole('dialog', { name: 'Edit template' });
    await user.clear(within(edit).getByRole('textbox', { name: /Name/ }));
    await user.type(within(edit).getByRole('textbox', { name: /Name/ }), 'Holiday hours 2026');
    await user.click(within(edit).getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByRole('dialog', { name: 'Holiday hours 2026' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete/ }));
    const confirm = await screen.findByRole('alertdialog', { name: /Delete “Holiday hours 2026”/ });
    await user.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => {
      expect(server.db.templates.some((t) => t.name.startsWith('Holiday hours'))).toBe(false);
    });
    expect(server.db.auditLog.slice(0, 3).map((e) => e.action)).toEqual([
      'Template deleted',
      'Template edited',
      'Template added',
    ]);
  });
});

describe('Ask Atlas', () => {
  it('answers a starter prompt, offers actions and audits the query', async () => {
    const { user, server, router } = renderApp('/ai?case=case-1');
    await findHeading('Ask Atlas');
    // The case from the URL is attached as context.
    expect((await screen.findByRole('button', { name: 'Remove context' })).parentElement).toHaveTextContent(
      'Margaret Ellison · Identity Theft',
    );
    await user.click(screen.getByRole('button', { name: /60-second walkthrough/ }));
    expect(await screen.findByText(/60-second tour/)).toBeInTheDocument();
    expect(server.db.auditLog[0]?.action).toBe('AI Chat query');
    await user.click(screen.getByRole('button', { name: 'Open Control Center' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/control-center');
    });
  });

  it('sends typed messages with Enter and saves a draft', async () => {
    const { user, server } = renderApp('/ai');
    await findHeading('Ask Atlas');
    await user.type(screen.getByRole('textbox', { name: 'Message Ask Atlas' }), 'draft a status update{Enter}');
    await user.click(await screen.findByRole('button', { name: 'Save as draft' }));
    await waitFor(() => {
      expect(server.db.drafts[0]).toMatchObject({ clientId: 'client-1', type: 'Status Update' });
    });
  });
});

describe('read-only pages', () => {
  it('shows onboarding progress', async () => {
    renderApp('/onboarding');
    await findHeading('Onboarding');
    expect(await screen.findByRole('progressbar', { name: 'Thomas Brennan onboarding progress' })).toHaveAttribute(
      'aria-valuetext',
      '2 of 5 steps complete',
    );
  });

  it('shows analytics', async () => {
    renderApp('/analytics');
    await findHeading('Analytics');
    expect(await screen.findByRole('list', { name: 'Open cases by journey' })).toBeInTheDocument();
    expect(screen.getByText('236')).toBeInTheDocument();
  });

  it('filters the audit log', async () => {
    const { user } = renderApp('/audit');
    await findHeading('Audit log');
    expect(await screen.findByText(/\d+ events/)).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Filter by action' }));
    await user.click(await screen.findByRole('option', { name: 'Sensitive reveals' }));
    expect(screen.getByText('1 events')).toBeInTheDocument();
  });

  it('simulates a connector sync', async () => {
    const { user } = renderApp('/connectors');
    await findHeading('Connectors');
    await user.click(await screen.findByRole('button', { name: 'Simulate Equifax sync' }));
    expect(await screen.findByText('Simulated Equifax sync')).toBeInTheDocument();
  });

  it('switches theme and remembers preferences', async () => {
    const { user } = renderApp('/settings');
    await findHeading('Settings');
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(document.documentElement).toHaveClass('dark');
    await user.click(screen.getByRole('switch', { name: 'SLA risk' }));
    expect(JSON.parse(localStorage.getItem('kii.preferences') ?? '{}')).toEqual({ 'n-sla': false });
    expect(screen.getByRole('switch', { name: 'Log every sensitive reveal' })).toBeDisabled();
    await user.click(screen.getByRole('radio', { name: 'Light' }));
    expect(document.documentElement).not.toHaveClass('dark');
  });
});
