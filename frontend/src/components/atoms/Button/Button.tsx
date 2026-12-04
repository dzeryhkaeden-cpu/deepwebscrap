import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Spinner } from '../Spinner';

export const buttonVariants = cva(
  [
    'relative inline-flex select-none items-center justify-center gap-2 rounded border',
    'font-mono uppercase tracking-terminal',
    'transition-[color,background-color,border-color,box-shadow,transform] duration-fast ease-terminal',
    'outline-none focus-visible:z-10 focus-visible:shadow-[var(--dws-focus-ring)]',
    'disabled:pointer-events-none disabled:opacity-40 aria-busy:cursor-progress',
  ],
  {
    variants: {
      variant: {
        primary:
          'border-matrix/70 bg-matrix/10 text-matrix hover:bg-matrix/20 hover:shadow-neon active:translate-y-px active:shadow-neon-soft',
        secondary:
          'border-line-strong bg-surface-2 text-ink hover:border-matrix/60 hover:text-matrix hover:shadow-neon-soft active:translate-y-px',
        ghost:
          'border-transparent bg-transparent text-ink/80 hover:bg-surface-2 hover:text-matrix active:translate-y-px',
        danger:
          'border-danger/70 bg-danger/10 text-danger hover:bg-danger/20 hover:shadow-neon-danger active:translate-y-px',
      },
      size: {
        sm: 'h-7 gap-1.5 px-2.5 text-2xs',
        md: 'h-9 px-3.5 text-xs',
        lg: 'h-11 px-5 text-sm',
      },
      fullWidth: {
        true: 'w-full',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
      fullWidth: false,
    },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;
export type ButtonSize = NonNullable<VariantProps<typeof buttonVariants>['size']>;

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    Omit<VariantProps<typeof buttonVariants>, 'fullWidth'> {
  /** Affiche le Spinner, désactive le bouton et pose `aria-busy`. */
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    loading = false,
    iconLeft,
    iconRight,
    fullWidth,
    disabled,
    children,
    type = 'button',
    ...props
  },
  ref,
) {
  return (
    <button
      {...props}
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading ? '' : undefined}
      className={cn(buttonVariants({ variant, size, fullWidth }), className)}
    >
      {loading ? (
        <Spinner size="sm" label="Traitement en cours" />
      ) : iconLeft ? (
        <span aria-hidden="true" className="shrink-0">
          {iconLeft}
        </span>
      ) : null}
      {children !== undefined && children !== null ? (
        <span className="truncate">{children}</span>
      ) : null}
      {iconRight && !loading ? (
        <span aria-hidden="true" className="shrink-0">
          {iconRight}
        </span>
      ) : null}
    </button>
  );
});

Button.displayName = 'Button';
