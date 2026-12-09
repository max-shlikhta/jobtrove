'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { api } from '@/lib/api';
import { useLabels } from '@/lib/labels';
import { Icon } from '../icon';
import { Button } from '../ui';

// The private ICS link for Google or Apple Calendar; a new link turns the old one off.
export const SubscriptionCard = () => {
  const [state, setState] = useState<'idle' | 'busy' | 'copied' | { error: unknown }>('idle');
  const t = useTranslations('subscription');
  const { errorMessage } = useLabels();

  const copy = async (rotate: boolean) => {
    if (rotate && !window.confirm(t('confirmRotate'))) {
      return;
    }

    setState('busy');

    try {
      const { url } = await api<{ url: string }>('/calendar/subscription', {
        method: rotate ? 'POST' : 'GET',
      });
      await navigator.clipboard.writeText(url);
      setState('copied');
    } catch (caught) {
      setState({ error: caught });
    }
  };

  return (
    <section className="ink-card-plain flex flex-col gap-3 rounded-[22px] p-5">
      <span className="flex items-center gap-2.5">
        <span className="flex size-8 items-center justify-center rounded-[10px] bg-white/10">
          <Icon name="calendar" size={16} />
        </span>
        <span className="text-[14.5px] font-extrabold">{t('title')}</span>
      </span>
      <p className="text-[13px] leading-relaxed text-ink-line">{t('text')}</p>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="ink"
          size="sm"
          icon={state === 'copied' ? 'check' : 'copy'}
          busy={state === 'busy'}
          onClick={() => void copy(false)}
        >
          {state === 'copied' ? t('copied') : t('copy')}
        </Button>
        <Button
          variant="ink-ghost"
          size="sm"
          icon="refresh"
          disabled={state === 'busy'}
          onClick={() => void copy(true)}
        >
          {t('rotate')}
        </Button>
      </div>
      {typeof state === 'object' && (
        <span className="text-[12.5px] font-semibold text-[#ffb4ae]">
          {errorMessage(state.error)}
        </span>
      )}
    </section>
  );
};
