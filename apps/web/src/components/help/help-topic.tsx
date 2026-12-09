import Link from 'next/link';
import { Icon } from '../icon';
import type { HelpStepLinkProps, HelpTopicCardProps } from './help.types';

const LINK = 'inline-flex items-center gap-1 self-start text-[13.5px] font-bold text-accent-text';

// A step's link: to another topic on this page, or to a page of the app.
const StepLink = ({ link }: HelpStepLinkProps) =>
  link.href.startsWith('#') ? (
    <a href={link.href} className={LINK}>
      {link.label}
      <Icon name="arrowRight" size={14} />
    </a>
  ) : (
    <Link href={link.href} className={LINK}>
      {link.label}
      <Icon name="arrowRight" size={14} />
    </Link>
  );

// One topic: what it is for, its steps numbered, and a note worth knowing. Its id is the anchor
// other topics and pages point to (/help#telegram).
export const HelpTopicCard = ({ topic }: HelpTopicCardProps) => (
  <section
    id={topic.id}
    data-area={topic.id}
    className="card flex scroll-mt-28 flex-col gap-4 rounded-[20px] p-5 lg:scroll-mt-6 lg:p-6"
  >
    <h2 className="flex items-center gap-3 text-[18px] font-extrabold tracking-[-0.01em]">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-[12px] bg-accent-soft text-accent-text">
        <Icon name={topic.icon} size={20} />
      </span>
      {topic.title}
    </h2>
    <p className="text-[14.5px] leading-relaxed text-secondary-foreground">{topic.intro}</p>
    {topic.steps.length > 0 && (
      <ol className="flex flex-col gap-3">
        {topic.steps.map((step, index) => (
          <li key={step.text} className="flex gap-3 text-[14.5px] leading-relaxed">
            <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-chip text-[12px] font-extrabold text-secondary-foreground">
              {index + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-1">
              <span>{step.text}</span>
              {step.link && <StepLink link={step.link} />}
            </span>
          </li>
        ))}
      </ol>
    )}
    {topic.note && (
      <p className="flex gap-2.5 rounded-2xl bg-chip px-3.5 py-3 text-[13.5px] leading-relaxed text-secondary-foreground">
        <Icon name="sparkle" size={16} className="mt-0.5 shrink-0 text-accent-text" />
        {topic.note}
      </p>
    )}
  </section>
);
