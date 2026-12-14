import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  TextareaHTMLAttributes,
} from 'react';
import type { ICON_SHAPES } from '../icon-shapes';
import type { SearchTerm } from '@/lib/search.types';
import type { Stage, StageTone } from '@/lib/types';

export type IconName = keyof typeof ICON_SHAPES;

export type IconProps = {
  name: IconName;
  size?: number;
  strokeWidth?: number;
  className?: string | undefined;
};

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'ink' | 'ink-ghost';
export type ButtonSize = 'md' | 'sm';

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName | undefined;
  iconEnd?: IconName | undefined;
  busy?: boolean;
};

export type LinkButtonProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName | undefined;
  iconEnd?: IconName | undefined;
  external?: boolean;
};

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName;
  label: string;
  variant?: 'secondary' | 'ghost' | 'ink';
  size?: 'md' | 'sm';
  badge?: boolean;
};

export type CardProps = {
  className?: string | undefined;
  children: ReactNode;
  title?: string | undefined;
  subtitle?: string | undefined;
  action?: ReactNode;
  as?: 'section' | 'div';
};

export type StagePillProps = {
  stage: Pick<Stage, 'key' | 'kind' | 'position' | 'name'> | undefined;
  size?: 'sm' | 'md';
  className?: string | undefined;
};

export type StageDotProps = {
  tone: StageTone;
  ring?: boolean;
  className?: string | undefined;
};

export type CompanyTileProps = {
  name: string;
  // The logo from the company's site; the monogram shows until it loads and if it fails.
  company?: { id: string; website: string | null } | null | undefined;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string | undefined;
};

export type SelectOption = {
  id: string;
  label: string;
  hint?: string | undefined;
  tone?: StageTone | undefined;
};

export type SelectProps = {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (id: string) => void;
  icon?: IconName | undefined;
  // The text on the closed button; the picked option's label when left out.
  display?: string | undefined;
  align?: 'start' | 'end';
  className?: string | undefined;
  variant?: 'button' | 'field' | 'ink';
  // Shows the label with the value ("Етап: усі") on the closed button.
  prefix?: boolean;
  disabled?: boolean;
};

export type MenuItem = {
  id: string;
  label: string;
  icon?: IconName | undefined;
  danger?: boolean;
  hint?: string | undefined;
};

export type MenuProps = {
  label: string;
  items: MenuItem[];
  onPick: (id: string) => void;
  trigger: ReactNode;
  align?: 'start' | 'end';
  triggerClassName?: string | undefined;
};

export type SheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
};

export type PageHeadProps = {
  eyebrow?: ReactNode;
  title: string;
  children?: ReactNode;
};

export type SearchProps = {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string | undefined;
  // Shows the Cmd+K badge, which opens the quick search.
  onPalette?: (() => void) | undefined;
  onSubmit?: (value: string) => void;
};

export type SegmentedOption = { id: string; label: string; count?: number | undefined };

export type SegmentedProps = {
  label: string;
  value: string;
  options: SegmentedOption[];
  onChange: (id: string) => void;
  className?: string | undefined;
  size?: 'md' | 'sm';
};

export type EmptyStateProps = {
  icon: IconName;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
};

export type SkeletonProps = { className?: string | undefined };

export type FieldProps = {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  children: (id: string) => ReactNode;
  aside?: ReactNode;
};

export type InputProps = InputHTMLAttributes<HTMLInputElement>;
export type PasswordInputProps = Omit<InputProps, 'type'>;
export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement>;

export type ChipProps = {
  children: ReactNode;
  icon?: IconName | undefined;
  tone?: 'plain' | 'accent' | 'strong';
  className?: string | undefined;
  // The whole text on hover, for a chip that may be cut short.
  title?: string | undefined;
};

export type AvatarProps = { size?: 'sm' | 'md' | 'header' | 'lg' };

export type RatingProps = {
  value: number | null;
  onChange?: (value: number) => void;
  size?: number;
  label?: string;
};

export type SparklineProps = {
  values: number[];
  color: string;
  className?: string | undefined;
  width?: number;
  height?: number;
};

export type GoalRingProps = { share: number; label: string; size?: number };

export type CheckboxProps = {
  checked: boolean;
  // Some of the rows under a header box are picked.
  mixed?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
};

export type MarkedProps = {
  text: string;
  terms: SearchTerm[];
};

export type ClearButtonProps = { onClear: () => void };
