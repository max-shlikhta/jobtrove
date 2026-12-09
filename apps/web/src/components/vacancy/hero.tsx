'use client';

import { useTranslations } from 'next-intl';
import { useSession } from '@/lib/session';
import { useFormat } from '@/lib/format';
import { stageEvent } from '@/lib/events';
import { isProgressStage } from '@/lib/stages';
import { Icon } from '../icon';
import { Button, CompanyTile, cx, IconButton, LinkButton, Menu, StagePill } from '../ui';
import type { MenuItem } from '../ui/ui.types';
import type { HeroProps } from './vacancy.types';

const MoreMenu = ({
  vacancy,
  stage,
  onMove,
  onEdit,
  onRemove,
  className,
}: Pick<HeroProps, 'vacancy' | 'stage' | 'onMove' | 'onEdit' | 'onRemove'> & {
  className: string;
}) => {
  const { stages } = useSession();
  const t = useTranslations('hero');
  const rejected = stages.find((item) => item.kind === 'rejected');
  const archived = stages.find((item) => item.kind === 'archived');
  const items: MenuItem[] = [
    { id: 'edit', label: t('edit'), icon: 'edit' },
    ...stages
      .filter((item) => isProgressStage(item) && item.id !== stage?.id)
      .map((item) => ({
        id: `stage:${item.id}`,
        label: t('toStage', { stage: item.name }),
        icon: 'arrowRight' as const,
      })),
    ...(rejected && rejected.id !== vacancy.stageId
      ? [{ id: `stage:${rejected.id}`, label: t('reject'), icon: 'rejected' as const }]
      : []),
    ...(archived && archived.id !== vacancy.stageId
      ? [{ id: `stage:${archived.id}`, label: t('archive'), icon: 'archive' as const }]
      : []),
    { id: 'delete', label: t('delete'), icon: 'trash', danger: true },
  ];

  return (
    <Menu
      label={t('actions')}
      align="end"
      items={items}
      onPick={(id) => {
        if (id === 'edit') {
          onEdit();
        } else if (id === 'delete') {
          onRemove();
        } else {
          onMove(id.slice('stage:'.length));
        }
      }}
      triggerClassName={className}
      trigger={<Icon name="more" size={18} />}
    />
  );
};

// The vacancy's head: company tile, title with its stage, the facts in one row and the actions.
export const Hero = ({
  vacancy,
  stage,
  nextStage,
  moving,
  onBack,
  onMove,
  onEdit,
  onRemove,
}: HeroProps) => {
  const { stages } = useSession();
  const t = useTranslations('hero');
  const format = useFormat();
  const company = vacancy.company?.name ?? '';
  const salary = format.salary(vacancy);
  const place = [vacancy.workFormat && format.workFormat(vacancy.workFormat), vacancy.location]
    .filter(Boolean)
    .join(', ');
  const steps = stages.filter(isProgressStage);
  const stepIndex = steps.findIndex((item) => item.id === stage?.id);
  const reached = stage && stageEvent(vacancy.events, stage.id);
  const iconButton =
    'btn-secondary inline-flex size-11 items-center justify-center rounded-[13px] text-icon';

  return (
    <>
      {/* Phone */}
      <section className="flex flex-col gap-3.5 lg:hidden">
        <div className="flex items-center gap-2">
          <IconButton icon="chevronLeft" label={t('back')} onClick={onBack} />
          <span className="flex-1" />
          {vacancy.url && (
            <a
              href={vacancy.url}
              target="_blank"
              rel="noreferrer"
              aria-label={t('openOriginal')}
              className={iconButton}
            >
              <Icon name="external" size={18} />
            </a>
          )}
          <MoreMenu
            vacancy={vacancy}
            stage={stage}
            onMove={onMove}
            onEdit={onEdit}
            onRemove={onRemove}
            className={iconButton}
          />
        </div>
        <div className="flex items-center gap-3">
          <CompanyTile name={company || vacancy.title} company={vacancy.company} size="lg" />
          <div className="flex min-w-0 flex-col gap-0.5">
            <h1 className="text-[20px] leading-tight font-extrabold tracking-[-0.02em]">
              {vacancy.title}
            </h1>
            <p className="truncate text-[13px] font-semibold text-muted-foreground">
              {[company, place].filter(Boolean).join(' · ')}
              {salary && (
                <>
                  {' · '}
                  <span className="font-extrabold text-foreground">{salary}</span>
                </>
              )}
            </p>
          </div>
        </div>
        {stage && isProgressStage(stage) ? (
          <div className="flex flex-col gap-1.5">
            <div className="flex gap-1" aria-hidden="true">
              {steps.map((item, index) => (
                <span
                  key={item.id}
                  className={cx(
                    'h-1 flex-1 rounded-full',
                    index < stepIndex
                      ? 'bg-primary'
                      : index === stepIndex
                        ? 'bg-primary-2/60'
                        : 'bg-track',
                  )}
                />
              ))}
            </div>
            <div className="flex justify-between text-[12px] font-semibold text-muted-foreground">
              <span>
                {t('step', { index: stepIndex + 1, total: steps.length })}{' '}
                <span className="font-extrabold text-primary">{stage.name}</span>
              </span>
              {reached && <span>{t('since', { day: format.shortDay(reached.occurredAt) })}</span>}
            </div>
          </div>
        ) : (
          <StagePill stage={stage} className="self-start" />
        )}
      </section>

      {/* Computer */}
      <div className="hidden flex-wrap items-center gap-4 lg:flex">
        <IconButton icon="chevronLeft" label={t('backToBoard')} onClick={onBack} />
        <CompanyTile name={company || vacancy.title} company={vacancy.company} size="xl" />
        <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-[24px] leading-tight font-extrabold tracking-[-0.02em]">
              {vacancy.title}
            </h1>
            <StagePill stage={stage} />
          </div>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] font-semibold text-secondary-foreground">
            {company && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="briefcase" size={15} className="text-icon" />
                {company}
              </span>
            )}
            {place && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="globe" size={15} className="text-icon" />
                {place}
              </span>
            )}
            {vacancy.source && (
              <span className="inline-flex items-center gap-1.5">
                <Icon name="link" size={15} className="text-icon" />
                {vacancy.source}
              </span>
            )}
            {salary && (
              <span className="inline-flex items-center gap-1.5 font-extrabold text-foreground">
                <Icon name="money" size={15} className="text-icon" />
                {salary}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {vacancy.url && (
            <LinkButton href={vacancy.url} external icon="external">
              {t('original')}
            </LinkButton>
          )}
          <MoreMenu
            vacancy={vacancy}
            stage={stage}
            onMove={onMove}
            onEdit={onEdit}
            onRemove={onRemove}
            className={iconButton}
          />
          {nextStage && (
            <Button
              variant="primary"
              iconEnd="arrowRight"
              busy={moving}
              onClick={() => {
                onMove(nextStage.id);
              }}
            >
              {t('moveTo', { stage: nextStage.name })}
            </Button>
          )}
        </div>
      </div>
    </>
  );
};
