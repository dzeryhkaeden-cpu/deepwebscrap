import { cn } from '@/lib/utils';
import { StatusDot, type StatusDotStatus } from '@/components/atoms';

export const PROXY_PROTOCOLS = ['HTTP', 'SOCKS5', 'TOR'] as const;
export type ProxyProtocol = (typeof PROXY_PROTOCOLS)[number];

const protocolStyles: Record<ProxyProtocol, string> = {
  HTTP: 'text-cyan',
  SOCKS5: 'text-amber',
  TOR: 'text-matrix',
};

const healthLabels: Record<StatusDotStatus, string> = {
  online: 'sain',
  offline: 'hors ligne',
  busy: 'saturé',
  warning: 'dégradé',
  error: 'en erreur',
};

/** Seuils de latence : < 200 ms vert, < 800 ms ambre, sinon rouge. */
export function latencyClass(latencyMs: number): string {
  if (latencyMs < 200) return 'text-matrix';
  if (latencyMs < 800) return 'text-amber';
  return 'text-danger';
}

export interface ProxyBadgeProps {
  protocol: ProxyProtocol;
  status: StatusDotStatus;
  latencyMs?: number;
  country?: string;
  host?: string;
  className?: string;
}

/** Pastille compacte d'un proxy : protocole, santé, latence, pays. */
export function ProxyBadge({
  protocol,
  status,
  latencyMs,
  country,
  host,
  className,
}: ProxyBadgeProps) {
  const tooltip = [
    `Proxy ${protocol}`,
    healthLabels[status],
    host,
    country,
    latencyMs !== undefined ? `${latencyMs} ms` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <span
      title={tooltip}
      data-protocol={protocol}
      className={cn(
        'inline-flex items-center gap-2 rounded border border-line bg-surface px-2 py-1',
        'font-mono text-2xs leading-none',
        className,
      )}
    >
      <StatusDot status={status} label={`Proxy ${protocol} ${healthLabels[status]}`} size="sm" />
      <span className={cn('uppercase tracking-terminal', protocolStyles[protocol])}>{protocol}</span>
      {country ? <span className="text-ink/70">{country}</span> : null}
      {latencyMs !== undefined ? (
        <span className={cn('tabular-nums', latencyClass(latencyMs))}>{latencyMs} ms</span>
      ) : null}
    </span>
  );
}
