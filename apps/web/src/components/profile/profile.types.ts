import type { Dashboard, Stage } from '@/lib/types';
import type { Theme } from '@/lib/theme';
import type { IconName } from '../ui/ui.types';

export type ProfileHeroProps = {
  // The shell's summary; the numbers show once it is loaded.
  summary: Dashboard | undefined;
};

export type HeroStat = { label: string; value: string };

export type GoalCardProps = {
  summary: Dashboard | undefined;
};

export type StageRowProps = {
  stage: Stage;
  count: number;
  onSaved: () => void;
};

export type SaveState = 'idle' | 'busy' | 'saved' | { error: unknown };

export type ThemeOption = { id: Theme; icon: IconName };

export type TwoFactorSetup = { secret: string; url: string };

export type TelegramStatus = { bot: string | null; connected: boolean };

export type QrCodeProps = { text: string; label: string; className?: string };
