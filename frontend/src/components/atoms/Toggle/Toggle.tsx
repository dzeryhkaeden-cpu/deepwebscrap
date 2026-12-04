import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type ToggleSize = 'sm' | 'md';

const trackStyles = {
  sm: 'h-4 w-8',
  md: 'h-5 w-10',
} as const;

const thumbStyles = {
  sm: 'size-2',
  md: 'size-2.5',
} as const;

const shiftStyles = {
  sm: 'translate-x-4',
  md: 'translate-x-5',
} as const;

export interface ToggleProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value'> {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: ReactNode;
  size?: ToggleSize;
}

/** Interrupteur angulaire ON/OFF, exposé comme `role="switch"`. */
export const Toggle = forwardRef<HTMLButtonElement, ToggleProps>(function Toggle(
  { className, checked, onCheckedChange, label, size = 'md', disabled, onClick, ...props },
  ref,
) {
  return (
    <button
      {...props}
      ref={ref}
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented) onCheckedChange?.(!checked);
      }}
      className={cn(
        'group inline-flex select-none items-center gap-2 font-mono text-xs text-ink',
        'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
        disabled && 'cursor-not-allowed opacity-40',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'relative flex shrink-0 items-center border px-1',
          'transition-[border-color,background-color,box-shadow] duration-fast',
          trackStyles[size],
          checked
            ? 'border-matrix/70 bg-matrix/15 text-matrix group-hover:shadow-neon-soft'
            : 'border-line-strong bg-surface-2 text-mute',
        )}
      >
        <span
          className={cn(
            'absolute left-1 top-1/2 -translate-y-1/2 bg-current',
            'transition-transform duration-fast',
            thumbStyles[size],
            checked ? shiftStyles[size] : 'translate-x-0',
          )}
        />
        <span
          className={cn(
            'relative z-10 text-[9px] font-bold uppercase leading-none tracking-terminal',
            checked ? 'ml-auto' : 'mr-auto',
          )}
        >
          {checked ? 'ON' : 'OFF'}
        </span>
      </span>
      {label ? <span className="leading-none">{label}</span> : null}
    </button>
  );
});

Toggle.displayName = 'Toggle';
