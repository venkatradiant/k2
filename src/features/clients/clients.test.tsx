import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { findHeading, renderApp } from '@/test/renderApp';

describe('Clients', () => {
  it('filters the directory', async () => {
    const { user } = renderApp('/clients');
    await findHeading('Clients');
    expect(await screen.findByText('14 clients')).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: 'Filter by status' }));
    await user.click(await screen.findByRole('option', { name: 'Dormant' }));
    expect(screen.getByText('2 clients')).toBeInTheDocument();
  });

  it('keeps contact details out of the page until revealed, and audits the reveal', async () => {
    const { user, server } = renderApp('/clients?focus=client-1');
    const panel = await screen.findByRole('dialog', { name: 'Margaret Ellison' });
    expect(within(panel).queryByText('m•••@email.com')).not.toBeInTheDocument();
    expect(within(panel).getByLabelText('Email hidden')).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Reveal' }));
    expect(await within(panel).findByText('m•••@email.com')).toBeInTheDocument();
    expect(server.db.auditLog[0]).toMatchObject({
      action: 'Sensitive reveal',
      details: 'Viewed contact details for Margaret Ellison',
    });
    await user.click(within(panel).getByRole('button', { name: 'Hide' }));
    expect(within(panel).queryByText('m•••@email.com')).not.toBeInTheDocument();
  });

  it('records a greeting for an upcoming birthday', async () => {
    const { user, server } = renderApp('/clients?focus=client-6');
    const panel = await screen.findByRole('dialog', { name: 'Jonathan Hale' });
    await user.click(within(panel).getByRole('button', { name: /Card mailed/ }));
    await waitFor(() => {
      expect(server.db.clients.find((c) => c.id === 'client-6')?.communications?.[0]).toMatchObject({
        channel: 'Mailed card',
        subject: 'Birthday greeting',
      });
    });
    expect(await within(panel).findByText(/Card mailed/)).toBeInTheDocument();
  });

  it('takes a new client through intake into the chosen journey', async () => {
    const { user, router, server } = renderApp('/clients?new=1');
    const dialog = await screen.findByRole('dialog', { name: 'New client intake' });
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(await within(dialog).findByText('Enter the household name.')).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: /Household name/ }), 'Okonjo');
    await user.type(within(dialog).getByRole('textbox', { name: /Contact email/ }), 'not-an-email');
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }));
    expect(await within(dialog).findByText('Enter a valid email address.')).toBeInTheDocument();
    await user.clear(within(dialog).getByRole('textbox', { name: /Contact email/ }));
    await user.click(within(dialog).getByRole('radio', { name: /Active incident/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }));

    const confirm = await screen.findByRole('dialog', { name: 'Confirm new case' });
    expect(within(confirm).getByText(/Okonjo household will be enrolled in/)).toBeInTheDocument();
    await user.click(within(confirm).getByRole('button', { name: 'Create case' }));
    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/cases\//);
    });
    expect(server.db.clients[0]).toMatchObject({
      name: 'Okonjo',
      householdName: 'Okonjo household',
      status: 'Onboarding',
    });
    expect(server.db.cases[0]).toMatchObject({ clientName: 'Okonjo', journey: 'Identity Theft', severity: 'High' });
    expect(server.db.auditLog.slice(0, 2).map((e) => e.action)).toEqual(['Created case', 'Created client']);
  });
});
