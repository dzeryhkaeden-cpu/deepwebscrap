import { useId } from 'react';
import { Download, Eye, MoreHorizontal, Pause, Play, RotateCcw, Square, Trash2 } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import {
  Badge,
  Button,
  Icon,
  StatusDot,
  type BadgeVariant,
  type StatusDotStatus,
} from '@/components/atoms';
import {
  DropdownMenu,
  ProgressBar,
  type DropdownMenuGroup,
} from '@/components/molecules';

export const JOB_STATUSES = ['queued', 'running', 'paused', 'done', 'failed'] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

const STATUS_META: Record<
  JobStatus,
  { label: string; badge: BadgeVariant; dot: StatusDotStatus; accent: 'matrix' | 'cyan' | 'amber' | 'danger' }
> = {
  queued: { label: 'en file', badge: 'neutral', dot: 'offline', accent: 'amber' },
  running: { label: 'en cours', badge: 'info', dot: 'busy', accent: 'matrix' },
  paused: { label: 'en pause', badge: 'warning', dot: 'warning', accent: 'amber' },
  done: { label: 'terminé', badge: 'success', dot: 'online', accent: 'cyan' },
  failed: { label: 'échoué', badge: 'danger', dot: 'error', accent: 'danger' },
};

const cardVariants = cva(
  'relative flex flex-col gap-2 rounded border border-line bg-surface p-3',
  {
    variants: {
      status: {
        queued: '',
        running: 'border-matrix/50 shadow-neon-soft',
        paused: 'border-amber/40',
        done: 'border-line',
        failed: 'border-danger/50',
      },
    },
    defaultVariants: { status: 'queued' },
  },
);

export interface JobSummary {
  id: string;
  name: string;
  target: string;
  status: JobStatus;
  /** 0-100. */
  progress?: number;
  pagesPerMinute?: number;
  errors?: number;
  durationMs?: number;
  pagesScraped?: number;
}

export interface JobCardAction {
  id: string;
  label: string;
  danger?: boolean;
  disabled?: boolean;
}

const DEFAULT_ACTIONS: readonly JobCardAction[] = [
  { id: 'logs', label: 'Voir les journaux' },
  { id: 'export', label: 'Exporter les résultats' },
  { id: 'duplicate', label: 'Dupliquer le job' },
  { id: 'delete', label: 'Supprimer', danger: true },
];

export interface JobCardProps {
  job: JobSummary;
  onStart?: (id: string) => void;
  onPause?: (id: string) => void;
  onStop?: (id: string) => void;
  onRetry?: (id: string) => void;
  onAction?: (actionId: string, jobId: string) => void;
  actions?: readonly JobCardAction[];
  className?: string;
}

const numberFormat = new Intl.NumberFormat('fr-FR');

/** Formate une durée en ms en `1 h 04 min`, `3 min 12 s` ou `840 ms`. */
export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const totalSeconds = Math.round(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours} h ${String(minutes).padStart(2, '0')} min`;
  if (minutes > 0) return `${minutes} min ${String(seconds).padStart(2, '0')} s`;
  return `${seconds} s`;
}

/** Carte d'un job : statut, progression, débit, erreurs et actions selon l'état. */
export function JobCard({
  job,
  onStart,
  onPause,
  onStop,
  onRetry,
  onAction,
  actions = DEFAULT_ACTIONS,
  className,
}: JobCardProps) {
  const titleId = useId();
  const meta = STATUS_META[job.status];
  const progress = job.progress ?? (job.status === 'done' ? 100 : 0);

  const groups: DropdownMenuGroup[] = [
    {
      id: 'job-actions',
      label: 'Actions',
      entries: actions.map((action) => ({
        id: action.id,
        label: action.label,
        danger: action.danger,
        disabled: action.disabled,
        icon:
          action.id === 'logs' ? (
            <Icon icon={Eye} size="sm" />
          ) : action.id === 'export' ? (
            <Icon icon={Download} size="sm" />
          ) : action.id === 'delete' ? (
            <Icon icon={Trash2} size="sm" />
          ) : undefined,
        onSelect: () => onAction?.(action.id, job.id),
      })),
    },
  ];

  return (
    <article
      aria-labelledby={titleId}
      aria-busy={job.status === 'running' || undefined}
      data-status={job.status}
      className={cn(cardVariants({ status: job.status }), className)}
    >
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3
            id={titleId}
            className="flex items-center gap-1.5 truncate font-mono text-sm text-ink"
          >
            <StatusDot status={meta.dot} label={`Job ${meta.label}`} size="sm" />
            <span className="truncate">{job.name}</span>
          </h3>
          <p className="mt-0.5 truncate font-mono text-2xs text-mute" title={job.target}>
            <span aria-hidden="true" className="text-matrix">&gt;</span> {job.target}
          </p>
        </div>

        <Badge variant={meta.badge} dot>
          {meta.label}
        </Badge>

        <DropdownMenu
          trigger={
            <button
              type="button"
              aria-label={`Actions secondaires pour ${job.name}`}
              className={cn(
                'flex size-6 shrink-0 items-center justify-center rounded-sm text-mute',
                'transition-colors duration-fast hover:text-matrix',
                'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
              )}
            >
              <Icon icon={MoreHorizontal} size="sm" />
            </button>
          }
          groups={groups}
        />
      </header>

      <ProgressBar
        label="progression"
        appearance="line"
        variant={meta.accent}
        value={progress}
      />

      <dl className="grid grid-cols-3 gap-2 font-mono text-2xs">
        <div className="flex flex-col gap-0.5">
          <dt className="uppercase tracking-terminal text-mute">pages/min</dt>
          <dd className="tabular-nums text-ink/85">
            {job.pagesPerMinute !== undefined ? numberFormat.format(job.pagesPerMinute) : '—'}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="uppercase tracking-terminal text-mute">erreurs</dt>
          <dd className={cn('tabular-nums', (job.errors ?? 0) > 0 ? 'text-danger' : 'text-ink/85')}>
            {job.errors !== undefined ? numberFormat.format(job.errors) : '—'}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="uppercase tracking-terminal text-mute">durée</dt>
          <dd className="tabular-nums text-ink/85">
            {job.durationMs !== undefined ? formatDuration(job.durationMs) : '—'}
          </dd>
        </div>
      </dl>

      <footer className="flex flex-wrap items-center gap-1.5 border-t border-line pt-2">
        {(job.status === 'queued' || job.status === 'paused') && (
          <Button
            size="sm"
            iconLeft={<Icon icon={Play} size="xs" />}
            onClick={() => onStart?.(job.id)}
          >
            {job.status === 'queued' ? 'démarrer' : 'reprendre'}
          </Button>
        )}

        {job.status === 'running' && (
          <Button
            size="sm"
            variant="secondary"
            iconLeft={<Icon icon={Pause} size="xs" />}
            onClick={() => onPause?.(job.id)}
          >
            pause
          </Button>
        )}

        {job.status === 'failed' && (
          <Button
            size="sm"
            variant="primary"
            iconLeft={<Icon icon={RotateCcw} size="xs" />}
            onClick={() => onRetry?.(job.id)}
          >
            réessayer
          </Button>
        )}

        {job.status === 'done' && (
          <Button
            size="sm"
            variant="secondary"
            iconLeft={<Icon icon={RotateCcw} size="xs" />}
            onClick={() => onRetry?.(job.id)}
          >
            relancer
          </Button>
        )}

        {job.status !== 'done' && job.status !== 'failed' && (
          <Button
            size="sm"
            variant="danger"
            iconLeft={<Icon icon={Square} size="xs" />}
            onClick={() => onStop?.(job.id)}
          >
            stop
          </Button>
        )}

        {job.pagesScraped !== undefined ? (
          <span className="ml-auto font-mono text-2xs tabular-nums text-mute">
            {numberFormat.format(job.pagesScraped)} pages
          </span>
        ) : null}
      </footer>
    </article>
  );
}
