'use client';

import { useTranslations } from 'next-intl';
import { Icon } from '../icon';
import { Button, Card, Chip } from '../ui';
import type { Vacancy } from '@/lib/types';

const List = ({
  title,
  items,
  icon,
  tone,
}: {
  title: string;
  items: string[];
  icon: 'check' | 'gift';
  tone: string;
}) => (
  <div className="flex min-w-0 flex-col gap-2">
    <h3 className="text-[11.5px] font-extrabold tracking-[0.06em] text-muted-foreground uppercase">
      {title}
    </h3>
    <ul className="flex flex-col gap-1.5">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-2 text-[13.5px] leading-snug">
          <Icon name={icon} size={15} strokeWidth={2.4} className={`mt-px shrink-0 ${tone}`} />
          {item}
        </li>
      ))}
    </ul>
  </div>
);

// The stack, what they ask and what they offer, then the full text folded away.
export const About = ({ vacancy, onEdit }: { vacancy: Vacancy; onEdit: () => void }) => {
  const empty =
    vacancy.stack.length + vacancy.requirements.length + vacancy.benefits.length === 0 &&
    !vacancy.description;
  const t = useTranslations('about');

  return (
    <Card
      title={t('title')}
      action={
        <Button size="sm" icon="edit" onClick={onEdit}>
          {t('edit')}
        </Button>
      }
    >
      {vacancy.stack.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {vacancy.stack.map((tag) => (
            <Chip key={tag} tone="accent" className="h-7 px-2.5 text-[12.5px]">
              {tag}
            </Chip>
          ))}
        </div>
      )}
      {(vacancy.requirements.length > 0 || vacancy.benefits.length > 0) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {vacancy.requirements.length > 0 && (
            <List
              title={t('requirements')}
              items={vacancy.requirements}
              icon="check"
              tone="text-success"
            />
          )}
          {vacancy.benefits.length > 0 && (
            <List
              title={t('benefits')}
              items={vacancy.benefits}
              icon="gift"
              tone="text-gold-deep"
            />
          )}
        </div>
      )}
      {vacancy.description && (
        <details className="group">
          <summary className="inline-flex items-center gap-1 text-[13.5px] font-bold text-accent-text">
            {t('description')}
            <Icon
              name="chevronDown"
              size={15}
              className="transition-transform group-open:rotate-180"
            />
          </summary>
          <p className="mt-2 text-[13.5px] leading-relaxed whitespace-pre-line text-secondary-foreground">
            {vacancy.description}
          </p>
        </details>
      )}
      {empty && <p className="text-muted-foreground">{t('empty')}</p>}
    </Card>
  );
};
