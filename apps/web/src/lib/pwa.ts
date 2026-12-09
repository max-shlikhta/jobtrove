'use client';

import { useEffect, useSyncExternalStore } from 'react';

// The service worker, and Chrome's "install" offer kept until the profile's button asks for it.
type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

let offer: InstallPrompt | undefined;
const listeners = new Set<() => void>();

const notify = () => {
  for (const listener of listeners) {
    listener();
  }
};

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offer = event as InstallPrompt;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    offer = undefined;
    notify();
  });
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useInstallOffer = () => {
  const available = useSyncExternalStore(
    subscribe,
    () => offer !== undefined,
    () => false,
  );

  const install = async () => {
    if (!offer) {
      return;
    }

    await offer.prompt();
    await offer.userChoice;
    offer = undefined;
    notify();
  };

  return { available, install };
};

export const useServiceWorker = () => {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
        console.warn('Service worker registration failed', error);
      });
    }
  }, []);
};

// Opened as the installed app (from the home screen), not in a browser tab.
export const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true);
