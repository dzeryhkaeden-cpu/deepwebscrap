import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellOff, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Button, Cursor, Icon, type BadgeVariant } from '@/components/atoms';
import { useReducedMotion } from '@/hooks';

export const ALERT_SEVERITIES = ['critical', 'warning', 'info'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

const SEVERITY_META: Record<
  AlertSeverity,
  { label: string; badge: BadgeVariant; border: string; text: string }
> = {
  critical: { label: 'critique', badge: 'danger', border: 'border-l-danger', text: 'text-danger' },
  warning: { label: 'avertissement', badge: 'warning', border: 'border-l-amber', text: 'text-amber' },
  info: { label: 'info', badge: 'info', border: 'border-l-cyan', text: 'text-cyan' },
};

export interface AlertItem {
  id: string;
  severity: AlertSeverity;
  message: string;
  /** Date ISO 8601. */
  timestamp: string;
  source?: string;
  acknowledged?: boolean;
}

const ALL_FILTER = 'all' as const;
export type AlertFilter = typeof ALL_FILTER | AlertSeverity;

/** Horodatage relatif en français (`il y a 4 min`). */
export function formatRelativeTime(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';

  const seconds = Math.round((now - then) / 1000);
  if (seconds < 5) return "à l'instant";
  if (seconds < 60) return `il y a ${seconds} s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `il y a ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `il y a ${hours} h`;
  return `il y a ${Math.round(hours / 24)} j`;
}

export interface AlertFeedProps {
  alerts: readonly AlertItem[];
  onAcknowledge?: (id: string) => void;
  onAcknowledgeAll?: () => void;
  filter?: AlertFilter;
  defaultFilter?: AlertFilter;
  onFilterChange?: (filter: AlertFilter) => void;
  /** Instant de référence pour les temps relatifs (tests déterministes). */
  now?: number;
  title?: string;
  className?: string;
}

/** Fil d'alertes : filtrage par sévérité, acquittement et nouvelles entrées animées. */
export function AlertFeed({
  alerts,
  onAcknowledge,
  onAcknowledgeAll,
  filter,
  defaultFilter = ALL_FILTER,
  onFilterChange,
  now,
  title = 'alertes',
  className,
}: AlertFeedProps) {
  const reduced = useReducedMotion();
  const [innerFilter, setInnerFilter] = useState<AlertFilter>(defaultFilter);
  const current = filter ?? innerFilter;

  const counts = useMemo(() => {
    const base: Record<AlertSeverity, number> = { critical: 0, warning: 0, info: 0 };
    for (const alert of alerts) base[alert.severity] += 1;
    return base;
  }, [alerts]);

  const visible = useMemo(
    () => (current === ALL_FILTER ? alerts : alerts.filter((alert) => alert.severity === current)),
    [alerts, current],
  );

  const pending = visible.filter((alert) => !alert.acknowledged).length;
  const reference = now ?? Date.now();

  const changeFilter = (next: AlertFilter): void => {
    if (filter === undefined) setInnerFilter(next);
    onFilterChange?.(next);
  };

  const filters: Array<{ id: AlertFilter; label: string; count: number }> = [
    { id: ALL_FILTER, label: 'toutes', count: alerts.length },
    ...ALERT_SEVERITIES.map((severity) => ({
      id: severity,
      label: SEVERITY_META[severity].label,
      count: counts[severity],
    })),
  ];

  return (
    <section
      aria-label="Fil d’alertes"
      className={cn('flex min-h-0 w-full flex-col rounded border border-line bg-surface', className)}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-2.5 py-1.5">
        <h2 className="font-mono text-2xs uppercase tracking-terminal text-ink/80">{title}</h2>
        <span className="font-mono text-2xs tabular-nums text-mute">
          ({pending} non acquittée{pending > 1 ? 's' : ''})
        </span>

        <div role="group" aria-label="Filtrer par sévérité" className="flex items-center gap-1">
          {filters.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={current === entry.id}
              onClick={() => changeFilter(entry.id)}
              className={cn(
                'flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-2xs uppercase',
                'transition-colors duration-fast outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
                current === entry.id
                  ? 'border-matrix/60 bg-matrix/10 text-matrix'
                  : 'border-transparent text-mute hover:text-ink',
              )}
            >
              <span>{entry.label}</span>
              <span className="tabular-nums opacity-70">{entry.count}</span>
            </button>
          ))}
        </div>

        {onAcknowledgeAll ? (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={onAcknowledgeAll}
            disabled={pending === 0}
            iconLeft={<Icon icon={CheckCheck} size="xs" />}
          >
            tout acquitter
          </Button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {visible.length === 0 ? (
          <p className="flex items-center gap-1 p-4 font-mono text-xs text-mute">
            <Icon icon={BellOff} size="sm" />
            no alerts
            <Cursor />
          </p>
        ) : (
          <ul aria-live="polite" className="flex flex-col divide-y divide-line/60">
            <AnimatePresence initial={false}>
              {visible.map((alert) => {
                const meta = SEVERITY_META[alert.severity];
                return (
                  <motion.li
                    key={alert.id}
                    initial={reduced ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reduced ? 0 : 0.16 }}
                    data-severity={alert.severity}
                    data-acknowledged={alert.acknowledged ? '' : undefined}
                    className={cn(
                      'flex items-start gap-2 border-l-2 px-2.5 py-2',
                      meta.border,
                      alert.acknowledged && 'opacity-55',
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={meta.badge}>{meta.label}</Badge>
                        {alert.source ? (
                          <span className="font-mono text-2xs text-cyan/80">{alert.source}</span>
                        ) : null}
                        <time
                          dateTime={alert.timestamp}
                          className="font-mono text-2xs text-mute"
                          title={new Date(alert.timestamp).toLocaleString('fr-FR')}
                        >
                          {formatRelativeTime(alert.timestamp, reference)}
                        </time>
                      </p>
                      <p className={cn('mt-1 font-mono text-xs text-ink/90', meta.text && '')}>
                        {alert.message}
                      </p>
                    </div>

                    {alert.acknowledged ? (
                      <Badge variant="neutral" outline className="shrink-0">
                        acquittée
                      </Badge>
                    ) : onAcknowledge ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="shrink-0"
                        onClick={() => onAcknowledge(alert.id)}
                        aria-label={`Acquitter l’alerte ${alert.id}`}
                      >
                        acquitter
                      </Button>
                    ) : null}
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>
    </section>
  );
}
