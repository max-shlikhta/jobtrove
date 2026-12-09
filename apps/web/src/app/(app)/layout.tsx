'use client';

import type { ReactNode } from 'react';
import { AppShell } from '@/components/app-shell';
import { PageSpinner } from '@/components/ui';
import { SessionProvider } from '@/lib/session';

const AppLayout = ({ children }: { children: ReactNode }) => (
  <SessionProvider fallback={<PageSpinner />}>
    <AppShell>{children}</AppShell>
  </SessionProvider>
);

export default AppLayout;
