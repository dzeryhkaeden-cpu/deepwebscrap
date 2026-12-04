import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  [
    'inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5',
    'font-mono text-2xs uppercase leading-none tracking-terminal',
    'whitespace-nowrap',
  ],
  {
    variants: {
      variant: {
        neutral: 'border-line-strong bg-surface-2 text-ink/80',
        success: 'border-matrix/50 bg-matrix/10 text-matrix',
        warning: 'border-amber/50 bg-amber/10 text-amber',
        danger: 'border-danger/50 bg-danger/10 text-danger',
        info: 'border-cyan/50 bg-cyan/10 text-cyan',
      },
      outline: {
        true: 'bg-transparent',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'neutral',
      outline: false,
    },
  },
);

const dotStyles = {
  neutral: 'bg-mute',
  success: 'bg-matrix',
  warning: 'bg-amber',
  danger: 'bg-danger',
  info: 'bg-cyan',
} as const;

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>['variant']>;

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    Omit<VariantProps<typeof badgeVariants>, 'variant'> {
  variant?: BadgeVariant;
}

/** Étiquette d'état compacte. Le point est purement décoratif (le texte porte le sens). */
export function Badge({
  className,
  variant = 'neutral',
  outline,
  dot = false,
  children,
  ...props
}: BadgeProps & { dot?: boolean }) {
  return (
    <span className={cn(badgeVariants({ variant, outline }), className)} {...props}>
      {dot ? (
        <span aria-hidden="true" className={cn('size-1.5 shrink-0', dotStyles[variant])} />
      ) : null}
      {children}
    </span>
  );
}
