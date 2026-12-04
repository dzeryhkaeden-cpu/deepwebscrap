import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const statusStyles = {
  online: 'bg-matrix shadow-neon',
  offline: 'bg-mute',
  busy: 'bg-cyan shadow-neon-cyan',
  warning: 'bg-amber shadow-neon-amber',
  error: 'bg-danger shadow-neon-danger',
} as const;

const sizeStyles = {
  sm: 'size-1.5',
  md: 'size-2',
} as const;

export type StatusDotStatus = keyof typeof statusStyles;
export type StatusDotSize = keyof typeof sizeStyles;

export interface StatusDotProps extends Omit<HTMLAttributes<HTMLSpanElement>, 'role'> {
  status: StatusDotStatus;
  /** Texte obligatoire : la couleur seule n'est jamais un critère accessible. */
  label: string;
  pulse?: boolean;
  size?: StatusDotSize;
}

/** Pastille d'état colorée ; le sens est porté par `label`, pas par la couleur. */
export function StatusDot({
  status,
  label,
  pulse = false,
  size = 'md',
  className,
  ...props
}: StatusDotProps) {
  return (
    <span
      {...props}
      role="img"
      aria-label={label}
      className={cn('inline-flex shrink-0 items-center justify-center', className)}
    >
      <span
        aria-hidden="true"
        data-status={status}
        className={cn('rounded-sm', sizeStyles[size], statusStyles[status], pulse && 'animate-pulse-glow')}
      />
    </span>
  );
}
