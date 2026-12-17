import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { findHeading, renderApp } from '@/test/renderApp';

describe('Alerts inbox', () => {
  it('filters by status and search', async () => {
    const { user } = renderApp('/alerts');
    await findHeading('Alerts');
    expect(await screen.findByText('Showing 22 of 22 alerts')).toBeInTheDocument();
    await user.click(within(screen.getByRole('group', { name: 'Alert status' })).getByRole('button', { name: /^New/ }));
    expect(screen.getByText('Showing 5 of 22 alerts')).toBeInTheDocument();
    await user.type(screen.getByRole('searchbox', { name: 'Search alerts' }), 'credit inquiry');
    expect(screen.getByText('Showing 1 of 22 alerts')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Clear/ }));
    expect(screen.getByText('Showing 22 of 22 alerts')).toBeInTheDocument();
  });

  it('links an unlinked alert to a client, opens a case, and lands on it', async () => {
    const { user, router, server } = renderApp('/alerts?open=alert-3');
    const panel = await screen.findByRole('dialog', { name: 'Credit inquiry notification' });
    await user.click(within(panel).getByRole('button', { name: /Link to client/ }));
    const picker = await screen.findByRole('dialog', { name: 'Link to client' });
    await user.type(within(picker).getByRole('textbox', { name: 'Find a client' }), 'okafor');
    await user.click(within(picker).getByRole('button', { name: /Daniel Okafor/ }));
    await waitFor(() => {
      expect(server.db.alerts.find((a) => a.id === 'alert-3')).toMatchObject({
        clientId: 'client-2',
        status: 'Triaged',
      });
    });

    const updated = await screen.findByRole('dialog', { name: 'Credit inquiry notification' });
    await user.click(await within(updated).findByRole('button', { name: /Open case/ }));
    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/cases\/case-/);
    });
    expect(await findHeading('Identity Theft Remediation')).toBeInTheDocument();
    expect(server.db.auditLog[0]?.action).toBe('Created case from alert');
  });

  it('dismisses an alert and can undo it', async () => {
    const { user, server } = renderApp('/alerts?open=alert-9');
    const panel = await screen.findByRole('dialog', { name: 'Newsletter subscription confirmation' });
    await user.click(within(panel).getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(server.db.alerts.find((a) => a.id === 'alert-9')?.status).toBe('Dismissed');
    });
    // Dismissing from the panel closes it, so the Undo toast is reachable.
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    await waitFor(() => {
      expect(server.db.alerts.find((a) => a.id === 'alert-9')?.status).toBe('New');
    });
  });

  it('emails the client from an alert with the outcome template and dismisses it', async () => {
    const { user, server } = renderApp('/alerts?open=alert-2');
    const panel = await screen.findByRole('dialog', { name: 'Unusual login attempt on banking portal' });
    await user.click(within(panel).getByRole('button', { name: /Email client/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Email Daniel Okafor' });
    const subject = within(dialog).getByRole('textbox', { name: /Subject/ });
    await waitFor(() => {
      expect(subject).toHaveValue('About the Financial alert from Equifax');
    });
    expect(within(dialog).getByRole<HTMLTextAreaElement>('textbox', { name: /Message/ }).value).toContain(
      'Dear Daniel Okafor',
    );
    await user.click(within(dialog).getByRole('button', { name: /Send email/ }));
    await waitFor(() => {
      expect(server.db.alerts.find((a) => a.id === 'alert-2')).toMatchObject({
        status: 'Dismissed',
        outcome: 'No action required',
      });
    });
    expect(server.db.clients.find((c) => c.id === 'client-2')?.communications?.[0]).toMatchObject({
      templateName: 'No Action Required',
      alertId: 'alert-2',
    });
  });

  it('blocks sending while a template variable is still unfilled', async () => {
    const { user } = renderApp('/alerts?open=alert-2');
    const panel = await screen.findByRole('dialog', { name: 'Unusual login attempt on banking portal' });
    await user.click(within(panel).getByRole('button', { name: /Email client/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Email Daniel Okafor' });
    await waitFor(() => {
      expect(within(dialog).getByRole('textbox', { name: /Subject/ })).not.toHaveValue('');
    });
    await user.click(within(dialog).getByRole('combobox', { name: 'Outcome' }));
    await user.click(await screen.findByRole('option', { name: 'Action taken' }));
    expect(await within(dialog).findByText(/Fill in \{\{actionTaken\}\}/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Send email/ })).toBeDisabled();
  });

  it('escalates an alert on a Pre-Victim case to Identity Theft', async () => {
    const { user, router, server } = renderApp('/alerts?open=alert-w');
    const panel = await screen.findByRole('dialog', { name: 'New credit account opened in client name' });
    await user.click(within(panel).getByRole('button', { name: 'Escalate to Identity Theft' }));
    const dialog = await screen.findByRole('dialog', { name: 'Convert to Identity Theft Remediation' });
    expect(within(dialog).getByRole('textbox', { name: /Reason/ })).toHaveValue(
      'New credit account opened in client name',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Confirm conversion' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/cases/case-w');
    });
    expect(server.db.cases.find((c) => c.id === 'case-w')).toMatchObject({ journey: 'Identity Theft', step: 1 });
    expect(server.db.alerts.find((a) => a.id === 'alert-w')?.status).toBe('Linked');
  });
});
