'use client';

import { useServiceWorker } from '@/lib/pwa';

export const PwaSupport = () => {
  useServiceWorker();
  return null;
};
