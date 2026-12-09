'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import { Icon } from '../icon';
import { Button, Sheet } from '../ui';
import { homeScreenWay } from '@/lib/home-screen';
import type { HomeScreenWay } from '@/lib/home-screen.types';
import { isStandalone, useInstallOffer } from '@/lib/pwa';
import type { InstallAppProps, InstallStep, InstallStepsProps } from './shell.types';

// The words of each step are in /locales (install.steps), named as the phone's own menus name
// them in that language.
const APPLE_STEPS: InstallStep[] = [
  { icon: 'upload', key: 'appleShare' },
  { icon: 'plus', key: 'appleHome' },
  { icon: 'check', key: 'appleAdd' },
];

// Browsers name the item differently, so both usual names are given.
const ANDROID_STEPS: InstallStep[] = [
  { icon: 'more', key: 'androidMenu' },
  { icon: 'download', key: 'androidInstall' },
  { icon: 'check', key: 'androidConfirm' },
];

const STEPS: Record<HomeScreenWay, InstallStep[]> = {
  apple: APPLE_STEPS,
  'apple-in-app': [{ icon: 'external', key: 'openSafari' }, ...APPLE_STEPS],
  android: ANDROID_STEPS,
  'android-in-app': [{ icon: 'external', key: 'openChrome' }, ...ANDROID_STEPS],
};

const noChange = () => () => undefined;

// As in Chatalog: «Встановити застосунок» in the phone's menu. Where the browser offers to install
// (Chrome on Android, once it has judged the site visited enough) it asks the browser; elsewhere,
// an iPhone above all, it asks for the steps by hand (InstallSteps, outside the menu, which closes).
// Not shown in the installed app itself, nor on a computer that has no offer (the profile has it).
export const InstallApp = ({ onSteps }: InstallAppProps) => {
  const offer = useInstallOffer();
  const t = useTranslations('install');
  // Read on the device only: the server knows neither the phone nor how the page was opened.
  const way = useSyncExternalStore(
    noChange,
    () =>
      isStandalone() ? 'installed' : homeScreenWay(navigator.userAgent, navigator.maxTouchPoints),
    () => 'installed' as const,
  );

  if (way === 'installed' || (!offer.available && way === undefined)) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => {
        if (offer.available) {
          void offer.install();
        }

        onSteps(offer.available ? null : (way ?? null));
      }}
      className="flex min-h-12 w-full items-center gap-3 rounded-[14px] bg-accent-soft px-3.5 text-left text-accent-text transition-colors duration-200 hover:brightness-105"
    >
      <Icon name="download" size={20} className="shrink-0" />
      <span className="flex min-w-0 flex-col py-2">
        <span className="text-[15px] font-bold">{t('title')}</span>
        <span className="text-xs font-semibold opacity-80">{t('lead')}</span>
      </span>
    </button>
  );
};

// The steps by hand, named as the phone's own menus name them.
export const InstallSteps = ({ way, onClose }: InstallStepsProps) => {
  const t = useTranslations('install');

  return (
    <Sheet
      open={way !== null}
      title={t('title')}
      onClose={onClose}
      footer={
        <Button icon="check" onClick={onClose}>
          {t('gotIt')}
        </Button>
      }
    >
      {way && (
        <ol className="flex flex-col gap-3">
          {STEPS[way].map((step, index) => (
            <li key={step.key} className="flex items-start gap-3">
              <span className="relative grid size-11 shrink-0 place-items-center rounded-2xl bg-chip">
                <Icon name={step.icon} size={21} />
                <span className="absolute -top-1 -left-1 grid size-5 place-items-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {index + 1}
                </span>
              </span>
              <span className="pt-0.5 text-[15px] leading-snug">{t(`steps.${step.key}`)}</span>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
};
