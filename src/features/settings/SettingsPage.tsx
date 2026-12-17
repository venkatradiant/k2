import { Monitor, Moon, Sun } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTheme, type Theme } from '@/app/providers/themeContext';
import { PageHeader } from '@/components/common/PageHeader';
import { Button } from '@/components/ui/Button';
import { Switch } from '@/components/ui/Checkbox';
import { Pill } from '@/components/ui/Pill';
import { useCurrentUser } from '@/features/auth/authContext';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { useUsers } from '@/services/api/queries';
import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const id = useId();
  return (
    <section
      aria-labelledby={id}
      className="grid gap-4 border-b border-border/70 py-6 last:border-0 md:grid-cols-[260px_1fr] md:gap-10"
    >
      <div>
        <h2 id={id} className="text-sm font-semibold">
          {title}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="surface divide-y divide-border/60">{children}</div>
    </section>
  );
}

type PrefKey = 'n-sla' | 'n-alert' | 'n-due' | 'n-aging' | 's-mask' | 's-close';

function ToggleRow({
  id,
  label,
  hint,
  prefs,
  setPref,
  locked,
}: {
  id: string;
  label: string;
  hint?: string;
  prefs?: Record<string, boolean>;
  setPref?: (id: PrefKey, v: boolean) => void;
  locked?: boolean;
}) {
  const hintId = `${id}-hint`;
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div>
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        {hint && (
          <p id={hintId} className="mt-0.5 text-xs text-muted-foreground">
            {hint}
          </p>
        )}
      </div>
      <Switch
        id={id}
        aria-describedby={hint ? hintId : undefined}
        checked={locked ? true : (prefs?.[id] ?? true)}
        disabled={locked}
        onCheckedChange={(v) => {
          setPref?.(id as PrefKey, v);
        }}
      />
    </div>
  );
}

const THEMES: { id: Theme; label: string; icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export default function SettingsPage() {
  const user = useCurrentUser();
  const { data: users = [] } = useUsers();
  const { theme, setTheme } = useTheme();
  // Preferences are remembered in this browser. They are not yet wired to notification delivery or masking rules (see docs).
  const [prefs, setPrefs] = useLocalStorage<Record<string, boolean>>('kii.preferences', {});
  const setPref = (id: PrefKey, v: boolean) => {
    setPrefs({ ...prefs, [id]: v });
  };

  return (
    <div className="max-w-5xl">
      <PageHeader title="Settings" description="Your profile, preferences, team, and security defaults." />
      <div className="mt-2">
        <Section title="Profile" description="How you appear to your team.">
          <div className="flex items-center gap-4 px-4 py-4">
            <span
              aria-hidden
              className="flex size-12 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground"
            >
              {initials(user.name)}
            </span>
            <div>
              <p className="font-medium">{user.name}</p>
              <p className="text-sm text-muted-foreground">
                {user.role} · {user.email}
              </p>
            </div>
          </div>
        </Section>

        <Section title="Appearance" description="Pick a theme. System follows your OS setting.">
          <div className="grid grid-cols-3 gap-2 p-3" role="radiogroup" aria-label="Theme">
            {THEMES.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={theme === o.id}
                onClick={() => {
                  setTheme(o.id);
                }}
                className={cn(
                  'focus-ring flex flex-col items-center gap-2 rounded-lg border px-3 py-4 text-sm font-medium transition-colors',
                  theme === o.id
                    ? 'border-primary bg-primary/5 text-primary'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <o.icon className="size-5" aria-hidden />
                {o.label}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Notifications" description="What should interrupt you. Remembered in this browser.">
          <ToggleRow
            id="n-sla"
            label="SLA risk"
            hint="When a case is within 24 hours of its deadline"
            prefs={prefs}
            setPref={setPref}
          />
          <ToggleRow id="n-alert" label="New high-severity alerts" prefs={prefs} setPref={setPref} />
          <ToggleRow id="n-due" label="Task due reminders" prefs={prefs} setPref={setPref} />
          <ToggleRow
            id="n-aging"
            label="Aging warnings"
            hint="Cases with no update in 5+ days"
            prefs={prefs}
            setPref={setPref}
          />
        </Section>

        <Section title="Team" description="People with access to this workspace.">
          {users.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span
                aria-hidden
                className="flex size-8 items-center justify-center rounded-full bg-muted text-xs font-semibold text-muted-foreground"
              >
                {initials(u.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {u.name} {u.id === user.id && <span className="text-muted-foreground">(you)</span>}
                </p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <Pill tone={u.role === 'Admin' || u.role === 'Client Specialist' ? 'blue' : 'gray'} dot={false}>
                {u.role}
              </Pill>
              <Button
                variant="ghost"
                size="sm"
                disabled
                aria-label={`Edit ${u.name} (not available yet)`}
                title="Not available yet"
              >
                Edit
              </Button>
            </div>
          ))}
        </Section>

        <Section title="Security" description="Defaults for handling sensitive client data.">
          <ToggleRow id="s-mask" label="Mask sensitive data by default" prefs={prefs} setPref={setPref} />
          <ToggleRow id="s-close" label="Require a reason to close a case" prefs={prefs} setPref={setPref} />
          <ToggleRow id="s-log" label="Log every sensitive reveal" hint="Always on — required for audit" locked />
        </Section>
      </div>
    </div>
  );
}
