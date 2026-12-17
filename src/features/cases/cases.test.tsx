import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { findHeading, renderApp } from '@/test/renderApp';

const rows = () => screen.getAllByRole('row').slice(1);

describe('Cases list', () => {
  it('switches views and filters', async () => {
    const { user } = renderApp('/cases');
    await findHeading('Cases');
    expect(await screen.findByRole('link', { name: 'Elena Reyes' })).toBeInTheDocument();
    const views = screen.getByRole('group', { name: 'Case view' });
    expect(within(views).getByRole('button', { name: /Active/ })).toHaveAttribute('aria-pressed', 'true');
    const active = rows().length;
    await user.click(within(views).getByRole('button', { name: /Closed/ }));
    expect(rows()).toHaveLength(2);
    await user.click(within(views).getByRole('button', { name: /All/ }));
    expect(rows()).toHaveLength(12);
    await user.type(screen.getByRole('searchbox', { name: 'Search cases' }), 'reyes');
    expect(rows()).toHaveLength(1);
    expect(active).toBeGreaterThan(1);
  });

  it('honours the ?sla=risk deep link and clears it', async () => {
    const { user, router } = renderApp('/cases?sla=risk');
    await findHeading('Cases');
    expect(await screen.findByText('SLA at risk only')).toBeInTheDocument();
    expect(rows().length).toBeGreaterThanOrEqual(4);
    await user.click(screen.getByRole('button', { name: /Clear/ }));
    await waitFor(() => {
      expect(router.state.location.search).toBe('');
    });
  });

  it('validates and creates a case from ?new=1, then opens it', async () => {
    const { user, router, server } = renderApp('/cases?new=1');
    const dialog = await screen.findByRole('dialog', { name: 'New case' });
    await user.click(within(dialog).getByRole('button', { name: 'Open case' }));
    expect(await within(dialog).findByText('Choose a client.')).toBeInTheDocument();
    expect(within(dialog).getByText('Choose an incident type.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('combobox', { name: /Client/ }));
    await user.click(await screen.findByRole('option', { name: /Priya Raman/ }));
    await user.click(within(dialog).getByRole('combobox', { name: /Incident type/ }));
    await user.click(await screen.findByRole('option', { name: 'Financial Fraud' }));
    await user.type(within(dialog).getByRole('textbox', { name: /Summary/ }), 'Card skimming');
    await user.click(within(dialog).getByRole('button', { name: 'Open case' }));

    await waitFor(() => {
      expect(router.state.location.pathname).toMatch(/^\/cases\/case-/);
    });
    const created = server.db.cases[0];
    expect(created).toMatchObject({
      clientName: 'Priya Raman',
      incidentType: 'Financial Fraud',
      journey: 'Pre-Victim',
      summary: 'Card skimming',
      step: 1,
    });
    expect(server.db.documents.filter((d) => d.caseId === created?.id)).toHaveLength(2);
    expect(await findHeading('Pre-Victim Onboarding')).toBeInTheDocument();
  });
});

describe('Case detail', () => {
  it('completes a journey step and records it in activity and the audit log', async () => {
    const { user, server } = renderApp('/cases/case-w');
    await findHeading('Pre-Victim Onboarding');
    expect(screen.getByRole('heading', { name: 'Step 3 of 5: Program Activation' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Complete step 3/ }));
    expect(await screen.findByRole('heading', { name: 'Step 4 of 5: Ongoing Alerts' })).toBeInTheDocument();
    expect(screen.getByText('Step 3 complete. Now on Step 4: Ongoing Alerts')).toBeInTheDocument();
    expect(server.db.auditLog[0]).toMatchObject({ action: 'Completed journey step', entityId: 'case-w' });
  });

  it('adds a note with Ctrl+Enter and changes status', async () => {
    const { user, server } = renderApp('/cases/case-1');
    await findHeading('Identity Theft Remediation');
    const note = screen.getByRole('textbox', { name: /Internal note/ });
    await user.type(note, 'Called the bureau');
    await user.keyboard('{Control>}{Enter}{/Control}');
    expect(await screen.findByText('Called the bureau')).toBeInTheDocument();
    expect(note).toHaveValue('');

    await user.click(screen.getByRole('combobox', { name: 'Case status' }));
    await user.click(await screen.findByRole('option', { name: 'Waiting on Client' }));
    expect(await screen.findByText('Status changed from Open to Waiting on Client')).toBeInTheDocument();
    expect(server.db.auditLog[0]).toMatchObject({
      action: 'Changed case status',
      details: 'Margaret Ellison: Open → Waiting on Client',
    });
  });

  it('converts a Pre-Victim case after a reason is given', async () => {
    const { user, server } = renderApp('/cases/case-w');
    await findHeading('Pre-Victim Onboarding');
    await user.click(screen.getByRole('button', { name: /Convert to Identity Theft/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Convert to Identity Theft Remediation' });
    await user.click(within(dialog).getByRole('button', { name: 'Confirm conversion' }));
    expect(await within(dialog).findByText('Say what happened.')).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Client phoned about fraud');
    await user.click(within(dialog).getByRole('button', { name: 'Confirm conversion' }));
    expect(await findHeading('Identity Theft Remediation')).toBeInTheDocument();
    expect(server.db.cases.find((c) => c.id === 'case-w')?.convertedFrom).toMatchObject({
      reason: 'Client phoned about fraud',
      fromStep: 3,
    });
  });

  it('opens tabs from the URL, toggles tasks, logs meetings and touchpoints', async () => {
    const { user, server } = renderApp('/cases/case-r?tab=tasks');
    await findHeading('Identity Theft Remediation');
    const toggle = await screen.findByRole('button', { name: /Mark done: Request outstanding IC3 report/ });
    await user.click(toggle);
    await waitFor(() => {
      expect(server.db.tasks.find((t) => t.id === 'task-r-1')?.status).toBe('Done');
    });

    await user.click(screen.getByRole('tab', { name: /Meetings/ }));
    await user.click(screen.getByRole('button', { name: /Log meeting/ }));
    await user.type(screen.getByRole('textbox', { name: /Outcome/ }), 'Reviewed disputes');
    await user.click(screen.getAllByRole('button', { name: 'Log meeting' }).at(-1)!);
    expect(await screen.findByText('Reviewed disputes')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Touchpoints' }));
    await user.click(screen.getByRole('button', { name: /Log touchpoint/ }));
    await user.click(screen.getAllByRole('button', { name: 'Log touchpoint' }).at(-1)!);
    await waitFor(() => {
      expect(server.db.clients.find((c) => c.id === 'client-r')?.touchpoints?.[0]?.type).toBe('Quarterly touchpoint');
    });

    await user.click(screen.getByRole('tab', { name: 'Household' }));
    expect(screen.getByText('Harlow Private Bank')).toBeInTheDocument();
  });

  it('shows not found for an unknown case', async () => {
    renderApp('/cases/nope');
    expect(await screen.findByText('Case not found')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Back to cases/ })).toHaveAttribute('href', '/cases');
  });

  it('edits the contract term and manages outreach', async () => {
    const { user, server } = renderApp('/cases/case-1?tab=contract');
    await findHeading('Identity Theft Remediation');
    await user.click(await screen.findByRole('combobox', { name: 'Billing terms' }));
    await user.click(await screen.findByRole('option', { name: 'Every 3 years' }));
    await waitFor(() => {
      expect(server.db.clients.find((c) => c.id === 'client-1')?.contract?.billing).toBe('Every 3 years');
    });
    await user.click(screen.getByRole('combobox', { name: 'Term length' }));
    await user.click(await screen.findByRole('option', { name: '3 years' }));
    await waitFor(() => {
      expect(server.db.clients.find((c) => c.id === 'client-1')?.contract?.termYears).toBe(3);
    });

    await user.click(screen.getByRole('button', { name: /Schedule outreach/ }));
    const title = screen.getByRole('textbox', { name: /What is sent/ });
    await user.clear(title);
    await user.type(title, 'Quarterly newsletter');
    await user.click(screen.getByRole('button', { name: 'Schedule' }));
    expect(await screen.findByText('Quarterly newsletter')).toBeInTheDocument();

    const before = server.db.clients.find((c) => c.id === 'client-1')?.communications?.length ?? 0;
    await user.click(screen.getAllByRole('button', { name: 'Mark sent' })[0]!);
    await waitFor(() => {
      expect(server.db.clients.find((c) => c.id === 'client-1')?.communications).toHaveLength(before + 1);
    });
    await user.click(screen.getByRole('button', { name: 'Remove Quarterly newsletter' }));
    await waitFor(() => {
      expect(screen.queryByText('Quarterly newsletter')).not.toBeInTheDocument();
    });
  });

  it('shows ongoing engagement on the last Pre-Victim step', async () => {
    const { user } = renderApp('/cases/case-w');
    await findHeading('Pre-Victim Onboarding');
    await user.click(screen.getByRole('button', { name: /Complete step 3/ }));
    await user.click(await screen.findByRole('button', { name: /Complete step 4/ }));
    expect(await screen.findByRole('heading', { name: 'Step 5 of 5: Ongoing Engagement' })).toBeInTheDocument();
    expect(screen.getByText('Ongoing engagement · touchpoints')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Complete step/ })).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Log touchpoint' })[0]!);
    expect(screen.getByRole('tab', { name: 'Touchpoints' })).toHaveAttribute('aria-selected', 'true');
  });

  it('exports the filtered cases as CSV', async () => {
    const createObjectURL = vi.fn(() => 'blob:x');
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = vi.fn();
    // jsdom can't follow a download link; the click itself is what we check.
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const { user } = renderApp('/cases');
    await findHeading('Cases');
    await user.click(await screen.findByRole('button', { name: /Export/ }));
    await user.click(await screen.findByRole('menuitem', { name: 'CSV' }));
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Exported \d+ cases/)).toBeInTheDocument();
  });
});
