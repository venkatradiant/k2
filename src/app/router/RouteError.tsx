import { AlertTriangle, Compass, RefreshCw } from 'lucide-react';
import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { Button } from '@/components/ui/Button';

/**
 * Route-level error boundary. Shows a calm message and a way out; the
 * technical detail goes to the console (and to monitoring when one is wired),
 * never to the screen.
 */
export function RouteError() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  useEffect(() => {
    if (!notFound) console.error('Route error', error);
  }, [error, notFound]);

  if (notFound) return <NotFound />;

  // A failed lazy chunk usually means a new version was deployed: reloading fixes it.
  const chunkFailed =
    error instanceof Error && /dynamically imported module|Importing a module script failed/i.test(error.message);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-6" role="alert">
      <div className="surface max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-destructive/10">
          <AlertTriangle className="size-6 text-destructive" aria-hidden />
        </div>
        <h1 tabIndex={-1} data-page-heading className="text-lg font-semibold">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {chunkFailed
            ? 'A newer version of the app is available.'
            : 'This page hit an unexpected problem. Your data has not been changed.'}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <Button variant="outline" asChild>
            <Link to="/control-center">Go to Control Center</Link>
          </Button>
          <Button
            onClick={() => {
              window.location.reload();
            }}
          >
            <RefreshCw aria-hidden /> Reload
          </Button>
        </div>
      </div>
    </div>
  );
}

export function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-background p-6 text-center">
      <div className="mb-5 flex size-14 items-center justify-center rounded-2xl bg-muted">
        <Compass className="size-6 text-muted-foreground" aria-hidden />
      </div>
      <p className="eyebrow">404</p>
      <h1 tabIndex={-1} data-page-heading className="mt-2 text-2xl font-semibold tracking-tight">
        This page doesn’t exist
      </h1>
      <p className="mt-2 max-w-sm text-sm text-muted-foreground">The link may be old, or the page moved.</p>
      <Button asChild className="mt-6">
        <Link to="/control-center">Back to Control Center</Link>
      </Button>
    </div>
  );
}
