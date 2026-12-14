'use client';

import { useTranslations } from 'next-intl';
import { isLiveToken } from '@/lib/api-tokens';
import { useFormat } from '@/lib/format';
import { Icon } from '../icon';
import { cx } from '../ui';
import type { AgentsHeroProps } from './integrations.types';

const AGENTS = ['Claude', 'ChatGPT', 'Claude Code', 'Cursor', 'Codex'];

// The dark card on top: is an agent connected, and what it does for the person. Lit green once a
// connector or a key exists, a pitch with the agents that fit before.
export const AgentsHero = ({ agents }: AgentsHeroProps) => {
  const t = useTranslations('integrationsPage');
  const format = useFormat();
  const live = agents?.filter((token) => isLiveToken(token)) ?? [];
  const connected = live.length > 0;
  const connectors = live.filter((token) => token.viaOAuth).length;
  const keys = live.length - connectors;
  const lastUsed = agents
    ?.map((token) => token.lastUsedAt)
    .filter((value): value is string => value !== null)
    .sort()
    .at(-1);

  return (
    <section className="ink-card-plain flex flex-col gap-5 rounded-[22px] p-5 lg:flex-row lg:items-center lg:justify-between lg:p-6">
      <div className="flex min-w-0 items-start gap-4">
        <span className="tile-gradient flex size-14 shrink-0 items-center justify-center rounded-[16px]">
          <Icon name="sparkle" size={26} />
        </span>
        <span className="flex min-w-0 flex-col gap-1.5">
          <span
            className={cx(
              'inline-flex items-center gap-1.5 self-start rounded-full px-2.5 py-1 text-[12px] font-extrabold',
              connected ? 'bg-[rgb(52_211_153/0.16)] text-[#6ee7b7]' : 'bg-white/8 text-ink-line',
            )}
          >
            <span
              className={cx(
                'size-2 rounded-full',
                connected ? 'animate-pulse bg-[#34d399]' : 'bg-white/40',
              )}
            />
            {connected ? t('on') : t('off')}
          </span>
          <span className="text-[22px] leading-tight font-extrabold tracking-[-0.02em]">
            {connected ? t('onTitle') : t('offTitle')}
          </span>
          <span className="max-w-[560px] text-[14px] leading-relaxed text-ink-line">
            {connected ? t('onText') : t('offText')}
          </span>
        </span>
      </div>
      {connected ? (
        <dl className="grid shrink-0 grid-cols-3 gap-1 rounded-2xl bg-white/6 p-1.5 lg:gap-1.5">
          {[
            { label: t('connectors', { count: connectors }), value: String(connectors) },
            { label: t('keys', { count: keys }), value: String(keys) },
            { label: t('lastUsed'), value: lastUsed ? format.ago(lastUsed) : '–' },
          ].map((stat) => (
            <div
              key={stat.label}
              className="flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1.5 py-2 lg:min-w-[96px] lg:px-3"
            >
              <dd className="text-center text-[20px] leading-none font-extrabold tracking-[-0.03em] tabular-nums">
                {stat.value}
              </dd>
              <dt className="text-center text-[11px] leading-tight font-semibold text-ink-muted">
                {stat.label}
              </dt>
            </div>
          ))}
        </dl>
      ) : (
        <ul className="flex flex-wrap gap-1.5 lg:max-w-[300px] lg:justify-end">
          {AGENTS.map((name) => (
            <li
              key={name}
              className="rounded-full bg-white/8 px-3 py-1.5 text-[12.5px] font-bold text-ink-line"
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
