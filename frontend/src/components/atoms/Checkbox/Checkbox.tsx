import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';

export type CheckboxSize = 'sm' | 'md';

const boxStyles = {
  sm: 'size-3.5 text-[9px]',
  md: 'size-4 text-[10px]',
} as const;

export interface CheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'size'> {
  label?: ReactNode;
  indeterminate?: boolean;
  size?: CheckboxSize;
}

/**
 * Case à cocher terminal `[x]` / `[ ]`. L'input natif reste dans le DOM
 * (focus, clavier, formulaires) mais est visuellement remplacé.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  {
    className,
    label,
    indeterminate = false,
    size = 'md',
    checked,
    defaultChecked = false,
    disabled,
    onChange,
    ...props
  },
  ref,
) {
  const innerRef = useRef<HTMLInputElement>(null);
  const [uncontrolled, setUncontrolled] = useState(defaultChecked);
  const isControlled = checked !== undefined;
  const isChecked = isControlled ? Boolean(checked) : uncontrolled;

  useImperativeHandle(ref, () => innerRef.current as HTMLInputElement);

  useEffect(() => {
    if (innerRef.current) {
      innerRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate, isChecked]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    if (!isControlled) setUncontrolled(event.target.checked);
    onChange?.(event);
  };

  const glyph = indeterminate ? '-' : isChecked ? 'x' : '';

  return (
    <label
      className={cn(
        'inline-flex cursor-pointer select-none items-center gap-2 font-mono text-xs text-ink',
        disabled && 'cursor-not-allowed opacity-40',
        className,
      )}
    >
      <span className="relative inline-flex items-center justify-center">
        <input
          {...props}
          ref={innerRef}
          type="checkbox"
          checked={checked}
          defaultChecked={isControlled ? undefined : defaultChecked}
          disabled={disabled}
          onChange={handleChange}
          aria-checked={indeterminate ? 'mixed' : undefined}
          className="peer absolute inset-0 z-10 cursor-[inherit] opacity-0 outline-none"
        />
        <span
          aria-hidden="true"
          className={cn(
            'flex items-center justify-center rounded-sm border bg-surface font-mono leading-none',
            'transition-[border-color,box-shadow,background-color] duration-fast',
            boxStyles[size],
            indeterminate || isChecked
              ? 'border-matrix/70 bg-matrix/10 text-matrix'
              : 'border-line-strong text-transparent',
            'peer-hover:border-matrix/50 peer-focus-visible:shadow-[var(--dws-focus-ring)]',
          )}
        >
          {glyph}
        </span>
      </span>
      {label ? <span className="leading-none">{label}</span> : null}
    </label>
  );
});

Checkbox.displayName = 'Checkbox';
