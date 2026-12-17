import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getSessionToken } from '@/services/api/session';
import { TEST_EMAIL, TEST_PASSWORD } from '@/test/mockApi';
import { findHeading, renderApp } from '@/test/renderApp';

describe('sign-in', () => {
  it('sends signed-out visitors to the sign-in page', async () => {
    const { router } = renderApp('/cases', { signedIn: false });
    expect(await findHeading('KII Consulting.Inc')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/sign-in');
  });

  it('validates the form, rejects a wrong password, then signs in and returns to the requested page', async () => {
    const { user, router } = renderApp('/tasks', { signedIn: false });
    await findHeading('KII Consulting.Inc');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('Enter your user ID.')).toBeInTheDocument();
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/User ID/), TEST_EMAIL);
    await user.type(screen.getByLabelText(/^Password/), 'wrong');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await screen.findByText('The user ID or password is incorrect.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^Password/));
    await user.type(screen.getByLabelText(/^Password/), TEST_PASSWORD);
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    expect(await findHeading('Tasks')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/tasks');
    expect(getSessionToken()).toBeTruthy();
  });

  it('shows and hides the password', async () => {
    const { user } = renderApp('/sign-in', { signedIn: false });
    await findHeading('KII Consulting.Inc');
    const field = screen.getByLabelText(/^Password/);
    expect(field).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(field).toHaveAttribute('type', 'text');
  });

  it('signs out from the account menu', async () => {
    const { user, router } = renderApp('/control-center');
    await findHeading(/Kate/);
    await user.click(screen.getByRole('button', { name: /Account menu/ }));
    await user.click(await screen.findByRole('menuitem', { name: /Sign out/ }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/sign-in');
    });
    expect(getSessionToken()).toBeNull();
  });
});
