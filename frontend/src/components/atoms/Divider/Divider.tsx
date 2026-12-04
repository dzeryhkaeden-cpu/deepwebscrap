import type { HTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const lineVariants = cva('border-line-strong', {
  variants: {
    variant: {
      solid: 'border-solid',
      dashed: 'border-dashed',
      glow: 'border-matrix/50 shadow-neon-soft',
    },
  },
  defaultVariants: {
    variant: 'solid',
  },
});

export type DividerVariant = NonNullable<VariantProps<typeof lineVariants>['variant']>;
export type DividerOrientation = 'horizontal' | 'vertical';

export interface DividerProps
  extends HTMLAttributes<HTMLDivElement>,
    Omit<VariantProps<typeof lineVariants>, 'variant'> {
  orientation?: DividerOrientation;
  /** Libellé centré entre deux traits (horizontal uniquement). */
  label?: string;
  variant?: DividerVariant;
}

/** Séparateur de sections. `label` n'est rendu qu'en orientation horizontale. */
export function Divider({
  className,
  orientation = 'horizontal',
  variant = 'solid',
  label,
  ...props
}: DividerProps) {
  if (orientation === 'vertical') {
    return (
      <div
        {...props}
        role="separator"
        aria-orientation="vertical"
        className={cn('flex h-full min-h-6 w-px flex-col self-stretch', className)}
      >
        <span aria-hidden="true" className={cn('w-0 flex-1 border-l', lineVariants({ variant }))} />
      </div>
    );
  }

  return (
    <div
      {...props}
      role="separator"
      aria-orientation="horizontal"
      className={cn('flex w-full items-center gap-3', className)}
    >
      <span aria-hidden="true" className={cn('h-0 flex-1 border-t', lineVariants({ variant }))} />
      {label ? (
        <span className="shrink-0 font-mono text-2xs uppercase tracking-terminal text-mute">
          {label}
        </span>
      ) : null}
      {label ? (
        <span aria-hidden="true" className={cn('h-0 flex-1 border-t', lineVariants({ variant }))} />
      ) : null}
    </div>
  );
}
