'use client';

import { useTranslations } from 'next-intl';
import { useInstallOffer } from '@/lib/pwa';
import { useSession } from '@/lib/session';
import { Button, Card, LinkButton } from '../ui';

// The app on the phone, the data in Excel and the way out.
export const DataCard = () => {
  const { signOut } = useSession();
  const install = useInstallOffer();
  const t = useTranslations('dataCard');

  return (
    <Card title={t('title')}>
      <p className="text-[13.5px] leading-relaxed text-muted-foreground">
        {t('text')}
        {install.available && ` ${t('installText')}`}
      </p>
      <div className="flex flex-wrap gap-2">
        <LinkButton href="/api/v1/vacancies/export.xlsx" download icon="download" size="sm">
          {t('export')}
        </LinkButton>
        <LinkButton href="/help" icon="help" size="sm">
          {t('help')}
        </LinkButton>
        {install.available && (
          <Button
            variant="secondary"
            size="sm"
            icon="upload"
            onClick={() => {
              void install.install();
            }}
          >
            {t('install')}
          </Button>
        )}
        <Button
          variant="danger"
          size="sm"
          icon="logout"
          onClick={() => {
            void signOut();
          }}
          className="ml-auto"
        >
          {t('signOut')}
        </Button>
      </div>
    </Card>
  );
};
