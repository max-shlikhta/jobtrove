'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';
import { Icon } from '../icon';
import { Card } from '../ui';

// Opens Jobtrove's add form with the page being read; it lives in the browser's bookmarks bar.
const bookmarklet = (origin: string) =>
  `javascript:(()=>{window.open('${origin}/?add='+encodeURIComponent(location.href),'_blank')})()`;

// «Зберегти в Jobtrove»: a bookmark to drag to the bar, and the phone's «Поділитися».
export const SaveButtonCard = () => {
  const ref = useRef<HTMLAnchorElement>(null);
  const t = useTranslations('saveButton');

  // React will not render a javascript: link, so it is set on the element itself.
  useEffect(() => {
    ref.current?.setAttribute('href', bookmarklet(window.location.origin));
  }, []);

  return (
    <Card title={t('title')}>
      <p className="text-[13.5px] leading-relaxed text-muted-foreground">{t('text')}</p>
      <div className="flex flex-wrap items-center gap-3">
        <a
          ref={ref}
          onClick={(event) => {
            event.preventDefault();
          }}
          className="btn-primary inline-flex h-10 cursor-grab items-center gap-2 rounded-[12px] px-4 text-[14px] font-bold active:cursor-grabbing"
        >
          <Icon name="sparkle" size={15} />
          {t('button')}
        </a>
        <span className="text-[12.5px] font-semibold text-muted-foreground">{t('drag')}</span>
      </div>
      <p className="flex gap-2 text-[12.5px] leading-relaxed text-muted-foreground">
        <Icon name="phone" size={14} className="mt-0.5 shrink-0" />
        {t('android')}
      </p>
    </Card>
  );
};
