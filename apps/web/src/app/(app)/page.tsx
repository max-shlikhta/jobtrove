'use client';

import { AppHeader } from '@/components/app-shell';
import { Activity } from '@/components/overview/activity';
import { Funnel } from '@/components/overview/funnel';
import { Greeting } from '@/components/overview/greeting';
import { Kpis } from '@/components/overview/kpis';
import { AttentionList } from '@/components/overview/attention';
import { SourcesList, UpcomingList } from '@/components/overview/lists';
import { ErrorNote, Skeleton } from '@/components/ui';
import { useTranslations } from 'next-intl';
import { useFormat } from '@/lib/format';
import { useLabels } from '@/lib/labels';
import type { Dashboard } from '@/lib/types';
import { useResource } from '@/lib/use-resource';

const OverviewPage = () => {
  const { data, error, reload } = useResource<Dashboard>('/dashboard');
  const t = useTranslations('nav');
  const format = useFormat();
  const { errorMessage } = useLabels();

  return (
    <>
      <AppHeader eyebrow={format.today()} title={t('overview')} />
      {!data ? (
        error ? (
          <ErrorNote>{errorMessage(error)}</ErrorNote>
        ) : (
          <div className="flex flex-col gap-4" aria-busy="true">
            <Skeleton className="h-28 rounded-[22px]" />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((index) => (
                <Skeleton key={index} className="h-32 rounded-[20px]" />
              ))}
            </div>
            <Skeleton className="h-64 rounded-[20px]" />
          </div>
        )
      ) : (
        <div className="appear-list flex flex-col gap-4 lg:gap-5">
          <Greeting data={data} />
          <Kpis data={data} />
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-5">
            <Funnel data={data} />
            <Activity data={data} />
          </div>
          <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3 lg:gap-5">
            <AttentionList data={data} onChanged={reload} />
            <UpcomingList data={data} />
            <SourcesList data={data} />
          </div>
        </div>
      )}
    </>
  );
};

export default OverviewPage;
