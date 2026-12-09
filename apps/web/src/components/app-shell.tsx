'use client';

import { type ReactNode, Suspense } from 'react';
import { PageWaiting, usePageReveal } from './shell/page-reveal';
import { ShellProvider } from './shell/shell-context';
import { PhoneLogo } from './shell/phone-logo';
import { PhoneMenu } from './shell/phone-menu';
import { Sidebar } from './shell/sidebar';
import { TabBar } from './shell/tab-bar';

export { AppHeader } from './shell/app-header';
export { useShell } from './shell/shell-context';
export { Logo } from './shell/sidebar';

// The page area. A page shows whole, once its first loads are in (shell/page-reveal.tsx): until
// then all of it but its header waits unseen (aria-busy, globals.css).
const PageArea = ({ children }: { children: ReactNode }) => {
  const page = usePageReveal();

  return (
    <>
      {/* page-motion: its blocks come into view one way (globals.css). */}
      <main
        aria-busy={!page.shown}
        className="page-motion flex min-w-0 flex-1 flex-col gap-4 px-[18px] pt-5 pb-32 sm:px-6 lg:gap-5 lg:px-8 lg:pt-7 lg:pb-10"
      >
        {children}
      </main>
      <PageWaiting waiting={page.waiting} />
    </>
  );
};

// The dark sidebar on a computer, the frosted tab bar on a phone. On a screen wider than the app
// (264px of sidebar + 1720px of page) the two stay together in the middle as one framed page, the
// same width on every tab, so every title stands in one place; around it the backdrop, the same on
// both sides.
export const AppShell = ({ children }: { children: ReactNode }) => (
  <ShellProvider>
    <div className="overflow-x-clip min-[2048px]:bg-backdrop">
      <div className="mx-auto flex min-h-dvh w-full max-w-[2048px] bg-background min-[2048px]:shadow-[0_0_0_1px_var(--frame-edge),0_0_48px_-12px_rgb(0_0_0/0.25)]">
        <Suspense>
          <Sidebar />
        </Suspense>
        <PageArea>{children}</PageArea>
        <Suspense>
          <TabBar />
        </Suspense>
        <Suspense>
          <PhoneLogo />
        </Suspense>
        <Suspense>
          <PhoneMenu />
        </Suspense>
      </div>
    </div>
  </ShellProvider>
);
