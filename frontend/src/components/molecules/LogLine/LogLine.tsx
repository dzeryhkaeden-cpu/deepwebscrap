import { Fragment, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Copy, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/atoms';

export const LOG_LEVELS = ['INFO', 'WARN', 'ERR', 'DEBUG'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

const levelStyles: Record<LogLevel, string> = {
  INFO: 'text-matrix',
  WARN: 'text-amber',
  ERR: 'text-danger',
  DEBUG: 'text-mute',
};

export interface LogLineProps {
  timestamp: string;
  level: LogLevel;
  message: string;
  source?: string;
  /** Terme à surligner (recherche). */
  highlight?: string;
  /** Détails multi-lignes (stack trace) dépliables. */
  details?: string;
  copyable?: boolean;
  onCopy?: (payload: string) => void;
  className?: string;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderHighlighted(text: string, term?: string): ReactNode {
  const needle = term?.trim();
  if (!needle) return text;

  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, 'gi'));
  return parts.map((part, index) =>
    part.toLowerCase() === needle.toLowerCase() ? (
      <mark key={`mark-${index}`} className="bg-matrix/20 text-matrix">
        {part}
      </mark>
    ) : (
      <Fragment key={`text-${index}`}>{part}</Fragment>
    ),
  );
}

/** Ligne de journal : niveau coloré, recherche surlignée, détails dépliables, copie. */
export function LogLine({
  timestamp,
  level,
  message,
  source,
  highlight,
  details,
  copyable = false,
  onCopy,
  className,
}: LogLineProps) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);

  const payload = [
    `${timestamp} [${level}]${source ? ` [${source}]` : ''} ${message}`,
    details ?? '',
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard?.writeText(payload);
    } catch {
      // Le presse-papiers peut être refusé (permissions) : on garde le feedback visuel.
    }
    setCopied(true);
    onCopy?.(payload);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div
      data-level={level}
      className={cn(
        'group flex gap-2 rounded-sm px-2 py-1 font-mono text-xs leading-relaxed',
        'hover:bg-surface-2/60',
        className,
      )}
    >
      <span className="shrink-0 tabular-nums text-mute">{timestamp}</span>
      <span className={cn('shrink-0 font-semibold', levelStyles[level])}>[{level}]</span>
      {source ? <span className="shrink-0 text-cyan/80">{source}</span> : null}

      <div className="min-w-0 flex-1">
        {details ? (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className={cn(
              'flex w-full items-start gap-1 text-left text-ink',
              'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
            )}
          >
            <Icon
              icon={expanded ? ChevronDown : ChevronRight}
              size="xs"
              color="mute"
              className="mt-0.5"
            />
            <span className="whitespace-pre-wrap break-words">
              {renderHighlighted(message, highlight)}
            </span>
          </button>
        ) : (
          <p className="whitespace-pre-wrap break-words text-ink">
            {renderHighlighted(message, highlight)}
          </p>
        )}

        {details && expanded ? (
          <pre className="mt-1 whitespace-pre-wrap break-words border-l border-line pl-2 text-2xs leading-relaxed text-mute">
            {details}
          </pre>
        ) : null}
      </div>

      {copyable ? (
        <button
          type="button"
          onClick={() => {
            void handleCopy();
          }}
          aria-label="Copier la ligne de journal"
          className={cn(
            'h-5 shrink-0 self-start rounded-sm p-0.5 text-mute opacity-0',
            'transition-opacity duration-fast hover:text-matrix',
            'focus-visible:opacity-100 focus-visible:shadow-[var(--dws-focus-ring)]',
            'group-hover:opacity-100',
          )}
        >
          <Icon icon={copied ? Check : Copy} size="xs" color={copied ? 'matrix' : 'mute'} />
        </button>
      ) : null}
    </div>
  );
}
