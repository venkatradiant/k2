import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { Dialog, SheetContent } from '@/components/ui/Dialog';
import { PageSkeleton } from '@/components/ui/Skeleton';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { CommandPalette } from './CommandPalette';
import { Logo, Sidebar, SidebarNav } from './Sidebar';
import { TopBar } from './TopBar';

/**
 * After a route change, scroll to the top and move focus to the new page's
 * heading so keyboard and screen-reader users land on the new content
 * (pages load lazily, so wait briefly for the heading to appear).
 */
function useFocusOnNavigate(scrollRef: React.RefObject<HTMLDivElement | null>) {
  const { pathname } = useLocation();
  // Compare with the last pathname (not a "first render" flag) so StrictMode's
  // double-run of effects in development doesn't move focus on initial load.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    scrollRef.current?.scrollTo({ top: 0 });
    let frame = 0;
    let tries = 0;
    const tick = () => {
      const heading = document.querySelector<HTMLElement>('main [data-page-heading]');
      if (heading) heading.focus({ preventScroll: true });
      else if (tries++ < 120) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [pathname, scrollRef]);
}

export function AppLayout() {
  const [collapsed, setCollapsed] = useLocalStorage('kii.sidebar.collapsed', false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  useFocusOnNavigate(scrollRef);

  return (
    <div className="flex h-dvh overflow-hidden bg-background">
      <a
        href="#main-content"
        className="sr-only z-[60] rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to main content
      </a>

      <Sidebar
        collapsed={collapsed}
        onToggle={() => {
          setCollapsed(!collapsed);
        }}
      />

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent
          side="left"
          className="w-[264px] max-w-[85vw] border-r-0 bg-sidebar text-white [&>button]:text-sidebar-foreground"
        >
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
          <DialogPrimitive.Description className="sr-only">Main navigation</DialogPrimitive.Description>
          <div className="flex h-16 items-center px-4">
            <Logo />
          </div>
          <SidebarNav
            onNavigate={() => {
              setMobileOpen(false);
            }}
          />
        </SheetContent>
      </Dialog>

      <div className="flex min-w-0 flex-1 flex-col">
        <div ref={scrollRef} className="flex-1 overflow-y-auto">
          <TopBar
            onOpenSearch={() => {
              setSearchOpen(true);
            }}
            onOpenMobileNav={() => {
              setMobileOpen(true);
            }}
          />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-[1440px] px-4 py-6 focus:outline-none sm:px-6 lg:px-8 lg:py-8"
          >
            <Suspense fallback={<PageSkeleton />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>

      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  );
}
