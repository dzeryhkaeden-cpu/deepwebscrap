import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Cursor, StatusDot, type StatusDotStatus } from '@/components/atoms';

const accentStyles = cva('', {
  variants: {
    accent: {
      matrix: 'text-matrix',
      cyan: 'text-cyan',
      amber: 'text-amber',
      danger: 'text-danger',
    },
  },
  defaultVariants: {
    accent: 'matrix',
  },
});

export type StatAccent = NonNullable<VariantProps<typeof accentStyles>['accent']>;

export interface StatCardProps {
  label: string;
  value: string | number;
  unit?: string;
  /** Variation en points / pourcents ; `undefined` masque le delta. */
  delta?: number;
  deltaSuffix?: string;
  /** Inverse la lecture : une hausse devient négative (ex. taux d'erreur). */
  deltaInverted?: boolean;
  /** Série de valeurs pour la sparkline (aucune librairie). */
  sparkline?: number[];
  status?: StatusDotStatus;
  statusLabel?: string;
  loading?: boolean;
  accent?: StatAccent;
  footer?: ReactNode;
  className?: string;
}

function sparklinePoints(values: number[]): string | null {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return values
    .map((value, index) => {
      const x = (index / (values.length - 1)) * 100;
      const y = 26 - ((value - min) / range) * 24;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/** Indicateur clé : valeur, variation, tendance et santé. */
export function StatCard({
  label,
  value,
  unit,
  delta,
  deltaSuffix = '%',
  deltaInverted = false,
  sparkline,
  status,
  statusLabel,
  loading = false,
  accent = 'matrix',
  footer,
  className,
}: StatCardProps) {
  const points = sparkline ? sparklinePoints(sparkline) : null;
  const deltaPositive = typeof delta === 'number' && delta > 0;
  const deltaNegative = typeof delta === 'number' && delta < 0;
  const deltaIsGood = deltaInverted ? deltaNegative : deltaPositive;
  const deltaIsBad = deltaInverted ? deltaPositive : deltaNegative;

  return (
    <section
      aria-busy={loading || undefined}
      className={cn(
        'relative flex min-w-0 flex-col gap-2 rounded border border-line bg-surface p-3',
        'transition-colors duration-fast hover:border-line-strong',
        className,
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <h3 className="truncate font-mono text-2xs uppercase tracking-terminal text-mute">
          {label}
        </h3>
        {status ? <StatusDot status={status} label={statusLabel ?? label} size="sm" /> : null}
      </header>

      {loading ? (
        <p className="flex items-baseline gap-1 font-mono text-xl text-mute">
          <span>loading</span>
          <Cursor />
          <span className="sr-only">Chargement de la statistique</span>
        </p>
      ) : (
        <p className="flex items-baseline gap-1.5">
          <span className={cn('font-mono text-3xl leading-none tracking-tight', accentStyles({ accent }))}>
            {value}
          </span>
          {unit ? <span className="font-mono text-2xs text-mute">{unit}</span> : null}
        </p>
      )}

      <div className="flex items-end justify-between gap-3">
        <div className="min-h-4 font-mono text-2xs">
          {typeof delta === 'number' ? (
            <span
              className={cn(
                'inline-flex items-center gap-1',
                deltaIsGood && 'text-matrix',
                deltaIsBad && 'text-danger',
                !deltaIsGood && !deltaIsBad && 'text-mute',
              )}
            >
              <span aria-hidden="true">{deltaPositive ? '▲' : deltaNegative ? '▼' : '■'}</span>
              <span>
                {delta > 0 ? '+' : ''}
                {delta}
                {deltaSuffix}
              </span>
              <span className="sr-only">
                {deltaPositive ? 'en hausse' : deltaNegative ? 'en baisse' : 'stable'}
                {deltaInverted ? ' (indicateur inversé)' : ''}
              </span>
            </span>
          ) : null}
        </div>

        {points ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 100 28"
            preserveAspectRatio="none"
            className={cn('h-7 w-20 shrink-0 opacity-80', accentStyles({ accent }))}
          >
            <polyline
              points={points}
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ) : null}
      </div>

      {footer ? <div className="border-t border-line pt-2 text-2xs text-mute">{footer}</div> : null}
    </section>
  );
}
