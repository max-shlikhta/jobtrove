'use client';

import { useTranslations } from 'next-intl';
import { AppHeader } from '@/components/app-shell';
import { AboutCard } from '@/components/profile/about-card';
import { AppearanceCard } from '@/components/profile/appearance-card';
import { DataCard } from '@/components/profile/data-card';
import { GoalCard } from '@/components/profile/goal-card';
import { IntegrationsLinkCard } from '@/components/profile/integrations-link-card';
import { PasswordCard } from '@/components/profile/password-card';
import { ProfileHero } from '@/components/profile/profile-hero';
import { SaveButtonCard } from '@/components/profile/save-button-card';
import { StagesCard } from '@/components/profile/stages-card';
import { TelegramCard } from '@/components/profile/telegram-card';
import { TwoFactorCard } from '@/components/profile/two-factor-card';
import { useShell } from '@/components/shell/shell-context';

const ProfilePage = () => {
  const { summary } = useShell();
  const t = useTranslations('profile');

  return (
    <>
      <AppHeader eyebrow={t('eyebrow')} title={t('title')} />
      <div className="appear-list flex flex-col gap-4 lg:gap-5">
        <ProfileHero summary={summary} />
        {/* Wide: two columns that the cards fill in turn, so both end at about the same height. */}
        <div className="appear-list flex flex-col gap-4 lg:block lg:columns-2 lg:gap-5 lg:*:mb-5 lg:*:break-inside-avoid">
          <GoalCard summary={summary} />
          <StagesCard />
          <AboutCard />
          <AppearanceCard />
          <TelegramCard />
          <IntegrationsLinkCard />
          <SaveButtonCard />
          <PasswordCard />
          <TwoFactorCard />
          <DataCard />
        </div>
      </div>
    </>
  );
};

export default ProfilePage;
