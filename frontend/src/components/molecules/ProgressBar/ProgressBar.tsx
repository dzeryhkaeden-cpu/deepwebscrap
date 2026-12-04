import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const colorStyles = cva('', {
  variants: {
    variant: {
      matrix: 'text-matrix',
      cyan: 'text-cyan',
      amber: 'text-amber',
      danger: 'text-danger',
    },
  },
  defaultVariants: {
    variant: 'matrix',
  },
});

export type ProgressVariant = NonNullable<VariantProps<typeof colorStyles>['variant']>;
export type ProgressAppearance = 'segments' | 'line';

export interface ProgressBarProps {
  /** Valeur courante (clampée entre 0 et `max`). */
  value?: number;
  max?: number;
  label?: string;
  appearance?: ProgressAppearance;
  variant?: ProgressVariant;
  indeterminate?: boolean;
  showValue?: boolean;
  segments?: number;
  className?: string;
}

/** Barre de progression terminal : segments █░ ou barre continue. */
export function ProgressBar({
  value = 0,
  max = 100,
  label,
  appearance = 'segments',
  variant = 'matrix',
  indeterminate = false,
  showValue = true,
  segments = 20,
  className,
}: ProgressBarProps) {
  const safeMax = max > 0 ? max : 100;
  const clamped = Math.min(safeMax, Math.max(0, Number.isFinite(value) ? value : 0));
  const percent = Math.round((clamped / safeMax) * 100);
  const totalSegments = Math.max(1, Math.floor(segments));
  const filled = indeterminate
    ? 0
    : Math.round((percent / 100) * totalSegments);

  return (
    <div className={cn('flex w-full flex-col gap-1', className)}>
      {label || showValue ? (
        <div className="flex items-baseline justify-between gap-2 font-mono text-2xs uppercase tracking-terminal text-mute">
          {label ? <span className="truncate">{label}</span> : <span aria-hidden="true" />}
          {showValue ? (
            <span className="shrink-0 tabular-nums text-ink/80">
              {indeterminate ? '···' : `${percent}%`}
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        role="progressbar"
        aria-label={label ?? 'Progression'}
        aria-valuemin={0}
        aria-valuemax={safeMax}
        aria-valuenow={indeterminate ? undefined : clamped}
        aria-valuetext={indeterminate ? 'En cours' : `${percent} %`}
        aria-busy={indeterminate || undefined}
        className={cn('w-full', colorStyles({ variant }))}
      >
        {appearance === 'segments' ? (
          <span aria-hidden="true" className="block truncate font-mono text-xs leading-none">
            {indeterminate ? (
              <span className="inline-block animate-sweep">████████</span>
            ) : (
              <>
                <span>{'█'.repeat(filled)}</span>
                <span className="text-mute/60">{'░'.repeat(totalSegments - filled)}</span>
              </>
            )}
          </span>
        ) : (
          <span aria-hidden="true" className="relative block h-1.5 w-full overflow-hidden bg-line">
            {indeterminate ? (
              <span className="absolute inset-y-0 left-0 w-1/3 animate-sweep bg-current" />
            ) : (
              <span
                className="block h-full bg-current transition-[width] duration-base ease-terminal"
                style={{ width: `${percent}%` }}
              />
            )}
          </span>
        )}
      </div>
    </div>
  );
}
