'use client';

import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AppHeader } from '@/components/app-shell';
import { Icon } from '@/components/icon';
import { Button, Card, ErrorNote, Skeleton } from '@/components/ui';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import { PRODUCT_NAME } from '@/lib/product';
import type { OAuthConsent } from '@/lib/types';
import { useResource } from '@/lib/use-resource';

// An AI app (Claude, ChatGPT) asks to connect as an MCP connector; the person allows it here,
// signed in, and the app gets its own key that shows in Profile > Integrations.
const ConnectView = () => {
  const request = useSearchParams().get('request') ?? '';
  const path = `/oauth-requests/${encodeURIComponent(request)}`;
  const { data, error: loadError } = useResource<OAuthConsent>(request ? path : null);
  const [busy, setBusy] = useState<'approve' | 'deny' | null>(null);
  const [error, setError] = useState<unknown>(null);
  const t = useTranslations('connect');
  const { errorMessage } = useLabels();
  const can = t.raw('can') as string[];

  const answer = async (choice: 'approve' | 'deny') => {
    setBusy(choice);
    setError(null);

    try {
      const { redirectUrl } = await api<{ redirectUrl: string }>(`${path}/${choice}`, {
        method: 'POST',
      });
      window.location.assign(redirectUrl);
    } catch (caught) {
      setError(caught);
      setBusy(null);
    }
  };

  return (
    <>
      <AppHeader eyebrow={t('eyebrow')} title={t('title')} />
      <Card className="max-w-[560px]">
        {!request || loadError ? (
          <ErrorNote>{t('expired')}</ErrorNote>
        ) : !data ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : (
          <>
            <div className="flex items-center gap-3">
              <span className="tile-gradient flex size-11 shrink-0 items-center justify-center rounded-[13px] text-white">
                <Icon name="sparkle" size={20} />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="text-[17px] font-extrabold">
                  {t('asks', { client: data.clientName ?? t('anApp'), product: PRODUCT_NAME })}
                </span>
                <span className="text-[13px] text-muted-foreground">
                  {t('returnTo', { host: data.redirectHost })}
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-1.5 text-[13.5px] leading-relaxed">
              <span className="font-bold">{t('canTitle')}</span>
              <ul className="flex flex-col gap-1 text-secondary-foreground">
                {can.map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <Icon name="check" size={14} className="text-success" />
                    {item}
                  </li>
                ))}
                <li className="flex items-center gap-2">
                  <Icon name="close" size={14} className="text-muted-foreground" />
                  {t('cannot')}
                </li>
              </ul>
            </div>
            <p className="text-[13px] leading-relaxed text-muted-foreground">{t('warning')}</p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                icon="check"
                busy={busy === 'approve'}
                disabled={busy !== null}
                onClick={() => void answer('approve')}
              >
                {t('allow')}
              </Button>
              <Button
                variant="ghost"
                busy={busy === 'deny'}
                disabled={busy !== null}
                onClick={() => void answer('deny')}
              >
                {t('cancel')}
              </Button>
            </div>
            {error !== null && <ErrorNote>{errorMessage(error)}</ErrorNote>}
          </>
        )}
      </Card>
    </>
  );
};

// useSearchParams needs a Suspense boundary when the page is built.
const ConnectPage = () => (
  <Suspense>
    <ConnectView />
  </Suspense>
);

export default ConnectPage;
