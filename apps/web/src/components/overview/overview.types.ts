import type { IconName } from '../ui/ui.types';
import type { Dashboard, StageTone } from '@/lib/types';

export type KpiProps = {
  label: string;
  value: string;
  icon: IconName;
  tone: StageTone;
  values: number[];
  // A change for the better is green, for the worse red; plain when it is only a fact.
  delta: { text: string; good: boolean | null } | null;
};

export type FunnelPeriod = keyof Dashboard['funnels'];

export type DashboardProps = { data: Dashboard };

export type Attention = Dashboard['attention'][number];

export type AttentionProps = DashboardProps & {
  // After an action the dashboard loads again.
  onChanged: () => void;
};

export type AttentionAction = {
  label: string;
  icon: IconName;
  run: (item: Attention) => Promise<unknown>;
};

export type AttentionKind = {
  tone: StageTone;
  title: (item: Attention) => string;
  line: (item: Attention) => string;
  actions: AttentionAction[];
};
