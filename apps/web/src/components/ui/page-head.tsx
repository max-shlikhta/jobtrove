import type { PageHeadProps } from './ui.types';

// The page title with a small line above it and the page's actions on the right.
export const PageHead = ({ eyebrow, title, children }: PageHeadProps) => (
  <header className="flex flex-wrap items-center gap-3">
    <div className="flex min-w-0 flex-[1_1_240px] flex-col gap-0.5">
      {eyebrow && <span className="text-[13px] font-bold text-muted-foreground">{eyebrow}</span>}
      <h1 className="text-[26px] leading-[1.15] font-extrabold tracking-[-0.03em] lg:text-[30px]">
        {title}
      </h1>
    </div>
    {children}
  </header>
);
