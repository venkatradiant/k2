import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LogIn } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import kiiLogo from '@/assets/images/kii-logo.png';
import { Button } from '@/components/ui/Button';
import { FormField } from '@/components/ui/FormField';
import { Input } from '@/components/ui/Input';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ApiError, errorMessage } from '@/services/api/client';
import { useAuth } from './authContext';

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your user ID.'),
  password: z.string().min(1, 'Enter your password.'),
});
type Values = z.infer<typeof schema>;

export default function SignInPage() {
  useDocumentTitle('Sign in');
  const { status, signIn } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [show, setShow] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } });

  const from = (location.state as { from?: string } | null)?.from ?? '/control-center';
  if (status === 'signed-in') return <Navigate to={from} replace />;

  const onSubmit = handleSubmit(async ({ email, password }) => {
    setFormError(null);
    try {
      await signIn(email, password);
      void navigate(from, { replace: true });
    } catch (error) {
      setFormError(
        error instanceof ApiError && error.status === 401
          ? 'The user ID or password is incorrect.'
          : errorMessage(error),
      );
    }
  });

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center rounded-xl bg-sidebar px-6 py-7 text-center">
          <img src={kiiLogo} alt="" className="h-14 w-auto" />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-white">KII Consulting.Inc</h1>
          <p className="mt-1 text-sm text-sidebar-foreground">Sign in to continue</p>
        </div>
        <form
          onSubmit={(e) => void onSubmit(e)}
          className="surface space-y-4 p-6"
          noValidate
          aria-describedby={formError ? 'signin-error' : undefined}
        >
          <FormField label="User ID" error={errors.email?.message} required>
            <Input
              type="email"
              autoComplete="username"
              placeholder="name@kii.com"
              {...register('email', {
                onChange: () => {
                  setFormError(null);
                },
              })}
            />
          </FormField>
          <FormField label="Password" error={errors.password?.message} required>
            <div className="relative">
              <Input
                type={show ? 'text' : 'password'}
                autoComplete="current-password"
                className="pr-11"
                {...register('password', {
                  onChange: () => {
                    setFormError(null);
                  },
                })}
              />
              <button
                type="button"
                onClick={() => {
                  setShow((s) => !s);
                }}
                aria-label={show ? 'Hide password' : 'Show password'}
                aria-pressed={show}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
              </button>
            </div>
          </FormField>
          {formError && (
            <p id="signin-error" role="alert" className="text-sm font-medium text-destructive">
              {formError}
            </p>
          )}
          <Button type="submit" className="w-full" loading={isSubmitting}>
            {!isSubmitting && <LogIn aria-hidden />} Sign in
          </Button>
        </form>
        <p className="mt-4 text-center text-xs text-muted-foreground">Internal use only</p>
      </div>
    </main>
  );
}
