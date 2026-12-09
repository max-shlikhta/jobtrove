'use client';

import { useTranslations } from 'next-intl';
import { AppHeader, useShell } from '@/components/app-shell';
import { AgentsHero } from '@/components/integrations/agents-hero';
import { ConnectorCard, KeysCard } from '@/components/integrations/integrations-cards';
import { LinkButton } from '@/components/ui';

// AI agents on a page of their own: the MCP connector for Claude and ChatGPT, keys for the rest.
const IntegrationsPage = () => {
  const { agents } = useShell();
  const t = useTranslations('integrationsPage');

  return (
    <>
      <AppHeader eyebrow={t('eyebrow')} title={t('title')} />
      <div className="appear-list flex flex-col gap-4 lg:gap-5">
        <AgentsHero agents={agents} />
        <div className="appear-list grid gap-4 lg:grid-cols-2 lg:items-start lg:gap-5">
          <ConnectorCard />
          <KeysCard />
        </div>
        <LinkButton href="/help#agents" variant="ghost" icon="help" className="self-start">
          {t('help')}
        </LinkButton>
      </div>
    </>
  );
};

export default IntegrationsPage;
