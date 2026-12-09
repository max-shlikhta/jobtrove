'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useSession } from '@/lib/session';
import { isClosedStage, stageTone } from '@/lib/stages';
import { cx, StageDot } from '../ui';
import type { ClosedStagesProps } from './board.types';

// «Відмова · N» and «Архів · N» beside the board: they open the list, and take a dragged card.
export const ClosedStages = ({ vacancies, dragging, onDrop }: ClosedStagesProps) => {
  const { stages } = useSession();
  const [over, setOver] = useState<string | null>(null);

  return (
    <div className="flex items-center gap-2">
      {stages.filter(isClosedStage).map((stage) => (
        <Link
          key={stage.id}
          href={`/vacancies?tab=${stage.kind}`}
          onDragOver={(event) => {
            if (dragging) {
              event.preventDefault();
              setOver(stage.id);
            }
          }}
          onDragLeave={() => {
            setOver(null);
          }}
          onDrop={(event) => {
            event.preventDefault();
            setOver(null);
            onDrop(event.dataTransfer.getData('text/plain'), stage.id);
          }}
          className={cx(
            'inline-flex h-9 items-center gap-2 rounded-full border bg-surface px-3.5 text-[13px] font-bold text-secondary-foreground shadow-xs transition-colors hover:border-border-strong',
            dragging ? 'border-dashed border-border-strong' : 'border-border',
            over === stage.id && 'border-solid border-accent bg-accent-soft text-accent-text',
          )}
        >
          <StageDot tone={stageTone(stage)} className="size-2" />
          {stage.name}
          <span className="font-extrabold text-foreground tabular-nums">
            {vacancies.filter((vacancy) => vacancy.stageId === stage.id).length}
          </span>
        </Link>
      ))}
    </div>
  );
};
