import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Markdown } from '@/components/common/Markdown';
import { EmptyState, QueryState } from '@/components/common/States';
import { BenchmarkBar, SeverityBadge, SlaIndicator } from '@/components/status/StatusBadges';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/Dialog';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { TooltipProvider } from '@/components/ui/Menu';
import { SegmentedControl } from '@/components/ui/Tabs';
import { ApiError } from '@/services/api/client';

describe('Button', () => {
  it('is a non-submitting button by default and blocks clicks while loading', async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(
      <Button onClick={onClick} loading>
        Save
      </Button>,
    );
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});

describe('FormField', () => {
  it('labels its control and links hint and error to it', () => {
    render(
      <FormField label="Title" hint="Keep it short" error="Add a title." required>
        <Input />
      </FormField>,
    );
    const input = screen.getByRole('textbox', { name: /Title/ });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
    expect(input).toHaveAccessibleDescription('Keep it short Add a title.');
    expect(screen.getByRole('alert')).toHaveTextContent('Add a title.');
  });

  it('leaves a standalone input alone', () => {
    render(<Input aria-label="Search" />);
    expect(screen.getByRole('textbox', { name: 'Search' })).not.toHaveAttribute('aria-invalid');
  });
});

describe('SegmentedControl', () => {
  function Harness() {
    const [v, setV] = useState<'a' | 'b'>('a');
    return (
      <SegmentedControl
        label="View"
        value={v}
        onChange={setV}
        options={[
          { id: 'a', label: 'Active', count: 3 },
          { id: 'b', label: 'Overdue', count: 2, alert: true },
        ]}
      />
    );
  }
  it('exposes the selected option and switches on click', async () => {
    render(<Harness />);
    expect(screen.getByRole('group', { name: 'View' })).toBeInTheDocument();
    const overdue = screen.getByRole('button', { name: /Overdue/ });
    expect(overdue).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(overdue);
    expect(overdue).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /Active/ })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('ConfirmDialog', () => {
  it('confirms or cancels', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Delete it?"
        description="Gone for good."
        confirmLabel="Delete"
        destructive
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole('alertdialog', { name: 'Delete it?' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onConfirm).toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});

describe('Markdown', () => {
  it('renders bold, code, lists and rules without injecting HTML', () => {
    const { container } = render(
      <Markdown content={'**Hi** `x`\n\n- one\n- two\n\n1. first\n---\n<script>alert(1)</script>'} />,
    );
    expect(screen.getByText('Hi').tagName).toBe('STRONG');
    expect(screen.getByText('x').tagName).toBe('CODE');
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
    expect(container.querySelectorAll('ol li')).toHaveLength(1);
    expect(container.querySelector('hr')).not.toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(screen.getByText('<script>alert(1)</script>')).toBeInTheDocument();
  });
});

describe('status badges', () => {
  it('gives screen readers the meaning, not just the colour', () => {
    render(
      <TooltipProvider>
        <SeverityBadge severity="High" />
        <SlaIndicator
          caseItem={{ slaRisk: 'risk', status: 'Open', slaDeadline: new Date(Date.now() + 3 * 3_600_000) }}
        />
        <SlaIndicator caseItem={{ slaRisk: 'safe', status: 'Closed' }} />
        <BenchmarkBar hoursUsed={236} />
      </TooltipProvider>,
    );
    expect(screen.getByText('Severity:')).toBeInTheDocument();
    expect(screen.getByText(/SLA at risk:/)).toBeInTheDocument();
    expect(screen.getByText('No SLA (closed)')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Benchmark hours used' })).toHaveAttribute(
      'aria-valuetext',
      '236 of 200 hours, Breached',
    );
  });
});

describe('QueryState', () => {
  const base = { data: undefined, isPending: false, isError: false, error: null, refetch: vi.fn() };
  it('shows loading, error with retry, and data', async () => {
    const { rerender } = render(<QueryState query={{ ...base, isPending: true }}>{() => 'data'}</QueryState>);
    expect(screen.getByRole('status')).toHaveTextContent('Loading');
    rerender(
      <QueryState query={{ ...base, isError: true, error: new ApiError(500, 'X', 'Server is down.') }}>
        {() => 'data'}
      </QueryState>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Server is down.');
    await userEvent.click(screen.getByRole('button', { name: /Try again/ }));
    expect(base.refetch).toHaveBeenCalled();
    rerender(<QueryState query={{ ...base, data: [1, 2] }}>{(d) => `got ${d.length}`}</QueryState>);
    expect(screen.getByText('got 2')).toBeInTheDocument();
  });

  it('renders an empty state', () => {
    render(<EmptyState icon={Inbox} title="Inbox zero" description="Nothing here" />);
    expect(screen.getByText('Inbox zero')).toBeInTheDocument();
  });
});
