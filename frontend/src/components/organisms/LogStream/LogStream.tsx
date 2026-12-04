import { useEffect, useMemo, useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import { Check, Copy, Pause, Play, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, Checkbox, Icon, Input } from '@/components/atoms';
import { LogLine, type LogLevel } from '@/components/molecules';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  message: string;
  source?: string;
}

const LEVELS: readonly LogLevel[] = ['INFO', 'WARN', 'ERR', 'DEBUG'];
const ALL = 'ALL' as const;
type LevelFilter = typeof ALL | LogLevel;

const levelAccent: Record<LogLevel, string> = {
  INFO: 'text-matrix',
  WARN: 'text-amber',
  ERR: 'text-danger',
  DEBUG: 'text-mute',
};

const ROW_HEIGHT = 24;

export interface LogStreamProps {
  entries: readonly LogEntry[];
  /** Nombre maximal de lignes conservées (les plus récentes). */
  maxLines?: number;
  height?: number;
  onCopy?: (payload: string) => void;
  ariaLabel?: string;
  className?: string;
}

/**
 * Flux de journaux virtualisé : filtre par niveau, recherche surlignée,
 * tampon borné, sélection copiable et autoscroll suspendu dès que l'utilisateur
 * remonte dans l'historique. `aria-live="off"` : le volume est trop élevé pour
 * une annonce par ligne.
 */
export function LogStream({
  entries,
  maxLines = 10_000,
  height = 360,
  onCopy,
  ariaLabel = 'Flux de journaux',
  className,
}: LogStreamProps) {
  const [level, setLevel] = useState<LevelFilter>(ALL);
  const [search, setSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [newCount, setNewCount] = useState(0);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set());
  const [copied, setCopied] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const previousLength = useRef(entries.length);

  const capped = useMemo(
    () => (entries.length > maxLines ? entries.slice(entries.length - maxLines) : entries),
    [entries, maxLines],
  );

  const counts = useMemo(() => {
    const base: Record<LogLevel, number> = { INFO: 0, WARN: 0, ERR: 0, DEBUG: 0 };
    for (const entry of capped) base[entry.level] += 1;
    return base;
  }, [capped]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return capped.filter((entry) => {
      if (level !== ALL && entry.level !== level) return false;
      if (!needle) return true;
      return (
        entry.message.toLowerCase().includes(needle) ||
        (entry.source?.toLowerCase().includes(needle) ?? false)
      );
    });
  }, [capped, level, search]);

  const virtualizer = useVirtualizer({
    count: filtered.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 14,
    initialRect: { width: 900, height },
  });

  useEffect(() => {
    const added = Math.max(0, entries.length - previousLength.current);
    previousLength.current = entries.length;

    if (autoScroll) {
      if (filtered.length > 0) {
        virtualizer.scrollToIndex(filtered.length - 1, { align: 'end' });
      }
      setNewCount(0);
    } else if (added > 0) {
      setNewCount((count) => count + added);
    }
    // `virtualizer` est volontairement exclu : l'instance change à chaque rendu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries.length, filtered.length, autoScroll]);

  const selectedCount = useMemo(
    () => filtered.reduce((total, entry) => (selected.has(entry.id) ? total + 1 : total), 0),
    [filtered, selected],
  );

  const toggleSelected = (id: string): void => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllVisible = (): void => {
    setSelected(new Set(filtered.map((entry) => entry.id)));
  };

  const clearSelection = (): void => {
    setSelected(new Set());
  };

  const copySelection = async (): Promise<void> => {
    const payload = filtered
      .filter((entry) => selected.has(entry.id))
      .map((entry) => `${entry.timestamp} [${entry.level}]${entry.source ? ` [${entry.source}]` : ''} ${entry.message}`)
      .join('\n');

    if (!payload) return;
    onCopy?.(payload);
    try {
      await navigator.clipboard?.writeText(payload);
    } catch {
      // Presse-papiers refusé : la sélection reste copiable via `onCopy`.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  const handleScroll = (): void => {
    const element = scrollRef.current;
    if (!element) return;
    const distanceToBottom = element.scrollHeight - element.scrollTop - element.clientHeight;
    if (distanceToBottom > 8 && autoScroll) setAutoScroll(false);
  };

  const levelButtons: Array<{ id: LevelFilter; label: string; count: number }> = [
    { id: ALL, label: 'tous', count: capped.length },
    ...LEVELS.map((entry) => ({ id: entry, label: entry, count: counts[entry] })),
  ];

  return (
    <section
      aria-label={ariaLabel}
      className={cn('flex min-h-0 w-full flex-col rounded border border-line bg-bg/80', className)}
    >
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-2 py-1.5">
        <div role="group" aria-label="Filtrer par niveau" className="flex items-center gap-1">
          {levelButtons.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={level === entry.id}
              onClick={() => setLevel(entry.id)}
              className={cn(
                'flex items-center gap-1 rounded-sm border px-1.5 py-0.5 font-mono text-2xs uppercase',
                'transition-colors duration-fast outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
                level === entry.id
                  ? 'border-matrix/60 bg-matrix/10 text-matrix'
                  : 'border-transparent text-mute hover:text-ink',
                entry.id !== ALL && levelAccent[entry.id as LogLevel],
              )}
            >
              <span>{entry.label}</span>
              <span className="tabular-nums opacity-70">{entry.count}</span>
            </button>
          ))}
        </div>

        <div className="ml-auto w-44 min-w-32">
          <Input
            size="sm"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Rechercher dans les journaux"
            placeholder="grep…"
            iconLeft={<Icon icon={Search} size="xs" />}
            containerClassName="h-7"
            className="text-2xs"
          />
        </div>

        <Button
          variant={autoScroll ? 'ghost' : 'secondary'}
          size="sm"
          aria-pressed={!autoScroll}
          onClick={() => {
            setAutoScroll((value) => !value);
            if (!autoScroll) setNewCount(0);
          }}
          iconLeft={<Icon icon={autoScroll ? Pause : Play} size="xs" />}
        >
          {autoScroll ? 'pause' : `reprendre${newCount > 0 ? ` (${newCount})` : ''}`}
        </Button>
      </div>

      <div
        ref={scrollRef}
        role="log"
        aria-live="off"
        aria-label={ariaLabel}
        onScroll={handleScroll}
        className="min-h-0 overflow-y-auto overflow-x-hidden"
        style={{ height }}
      >
        <div className="relative w-full" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const entry = filtered[virtualRow.index];
            if (!entry) return null;
            const isSelected = selected.has(entry.id);
            return (
              <div
                key={entry.id}
                data-selected={isSelected ? '' : undefined}
                className={cn(
                  'absolute left-0 top-0 flex w-full items-start gap-1 px-2',
                  'hover:bg-surface-2/60 data-[selected]:bg-matrix/10',
                )}
                style={{ height: virtualRow.size, transform: `translateY(${virtualRow.start}px)` }}
              >
                <Checkbox
                  size="sm"
                  className="mt-1 shrink-0"
                  aria-label={`Sélectionner la ligne ${entry.id}`}
                  checked={isSelected}
                  onChange={() => toggleSelected(entry.id)}
                />
                <div className="min-w-0 flex-1">
                  <LogLine
                    timestamp={entry.timestamp}
                    level={entry.level}
                    message={entry.message}
                    {...(entry.source !== undefined ? { source: entry.source } : {})}
                    {...(search.trim() ? { highlight: search.trim() } : {})}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <p className="p-4 font-mono text-xs text-mute">
            {capped.length === 0 ? 'aucun journal pour le moment' : 'aucune ligne ne correspond au filtre'}
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-line px-2 py-1.5 font-mono text-2xs text-mute">
        <span aria-live="polite">
          {filtered.length.toLocaleString('fr-FR')} / {capped.length.toLocaleString('fr-FR')} lignes
        </span>
        <span aria-hidden="true" className="text-line-strong">
          |
        </span>
        <span>tampon {maxLines.toLocaleString('fr-FR')} max</span>
        {entries.length > capped.length ? (
          <span className="text-amber">
            {entries.length.toLocaleString('fr-FR')} reçues, plus anciennes écartées
          </span>
        ) : null}
        {autoScroll ? (
          <span className="ml-auto text-matrix">autoscroll</span>
        ) : (
          <span className="ml-auto text-amber">autoscroll suspendu</span>
        )}

        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={selectAllVisible} disabled={filtered.length === 0}>
            tout
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearSelection}
            disabled={selectedCount === 0}
          >
            aucun
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              void copySelection();
            }}
            disabled={selectedCount === 0}
            aria-label={`Copier la sélection (${selectedCount})`}
            iconLeft={<Icon icon={copied ? Check : Copy} size="xs" color={copied ? 'matrix' : 'mute'} />}
          >
            copier
          </Button>
        </div>
      </div>
    </section>
  );
}
