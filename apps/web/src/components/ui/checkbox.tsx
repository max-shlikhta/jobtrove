import { Icon } from '../icon';
import { cx } from './cx';
import type { CheckboxProps } from './ui.types';

// A square box with an indigo check; the tap target around it is 44 px.
export const Checkbox = ({ checked, mixed = false, label, onChange }: CheckboxProps) => (
  <button
    type="button"
    role="checkbox"
    aria-checked={mixed ? 'mixed' : checked}
    aria-label={label}
    onClick={(event) => {
      event.stopPropagation();
      onChange(!checked);
    }}
    className="group -m-3 flex size-11 shrink-0 items-center justify-center"
  >
    <span
      className={cx(
        'flex size-[18px] items-center justify-center rounded-[6px] border transition-colors',
        checked || mixed
          ? 'border-primary bg-primary text-primary-foreground'
          : 'border-border-strong bg-surface group-hover:border-primary-2',
      )}
    >
      {mixed ? (
        <span className="h-0.5 w-2 rounded-full bg-current" />
      ) : (
        checked && <Icon name="check" size={12} strokeWidth={3} />
      )}
    </span>
  </button>
);
