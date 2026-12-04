import { useEffect, useMemo, useRef, useState } from 'react';
import { Power, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Button, Cursor, Icon } from '@/components/atoms';
import { ProgressBar } from '@/components/molecules';
import { useReducedMotion } from '@/hooks';

export type BootLineStatus = 'ok' | 'warn' | 'error';

export interface BootLine {
  id: string;
  text: string;
  status?: BootLineStatus;
  /** Information secondaire alignée à droite (version, latence…). */
  meta?: string;
  /** Délai propre à cette ligne, sinon `lineDelay`. */
  delayMs?: number;
}

const statusMeta: Record<BootLineStatus, { badge: 'success' | 'warning' | 'danger'; label: string }> =
  {
    ok: { badge: 'success', label: 'ok' },
    warn: { badge: 'warning', label: 'warn' },
    error: { badge: 'danger', label: 'err' },
  };

export interface BootSequenceProps {
  lines: readonly BootLine[];
  /** Appelé une seule fois, quand toutes les lignes sont révélées. */
  onComplete?: () => void;
  onSkip?: () => void;
  /** Révélation automatique ; `false` n'affiche que la première ligne. */
  autoStart?: boolean;
  /** Délai de base entre deux lignes (ms). */
  lineDelay?: number;
  title?: string;
  subtitle?: string;
  skipLabel?: string;
  className?: string;
}

/**
 * Séquence de démarrage terminal : lignes révélées progressivement,
 * progression, saut possible. Sans animation si `prefers-reduced-motion`
 * (toutes les lignes apparaissent immédiatement).
 */
export function BootSequence({
  lines,
  onComplete,
  onSkip,
  autoStart = true,
  lineDelay = 220,
  title = 'deepwebscraper · boot',
  subtitle = 'initialisation du nœud tor',
  skipLabel = 'passer',
  className,
}: BootSequenceProps) {
  const reduced = useReducedMotion();
  const [revealed, setRevealed] = useState(0);
  const completedRef = useRef(false);

  const delays = useMemo(
    () =>
      lines.map((line, index) => {
        const previous = lines
          .slice(0, index)
          .reduce((sum, entry) => sum + (entry.delayMs ?? lineDelay), 0);
        return previous + (line.delayMs ?? lineDelay);
      }),
    [lines, lineDelay],
  );

  useEffect(() => {
    if (reduced) {
      setRevealed(lines.length);
      return;
    }
    if (!autoStart) return;

    const timers = delays.map((ms, index) =>
      setTimeout(() => {
        setRevealed((current) => Math.max(current, index + 1));
      }, ms),
    );

    return () => {
      for (const timer of timers) clearTimeout(timer);
    };
  }, [autoStart, reduced, delays, lines.length]);

  useEffect(() => {
    if (lines.length > 0 && revealed < lines.length) return;
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete?.();
  }, [revealed, lines.length, onComplete]);

  const done = revealed >= lines.length;
  const visible = lines.slice(0, revealed);

  const skip = (): void => {
    setRevealed(lines.length);
    onSkip?.();
  };

  return (
    <section
      aria-label={title}
      aria-busy={!done || undefined}
      data-state={done ? 'done' : 'booting'}
      className={cn(
        'flex w-full flex-col rounded border border-line bg-bg/95 font-mono',
        'shadow-panel',
        className,
      )}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <Icon icon={Power} size="sm" color="matrix" />
        <h2 className="text-xs uppercase tracking-terminal text-ink">{title}</h2>
        <span className="text-2xs text-mute">{subtitle}</span>
        <Badge variant={done ? 'success' : 'info'} className="ml-auto" dot>
          {done ? 'prêt' : 'démarrage'}
        </Badge>
      </header>

      <ol
        aria-live="polite"
        aria-relevant="additions"
        className="flex min-h-[9rem] flex-col gap-0.5 px-3 py-2 text-xs"
      >
        {visible.map((line) => {
          const meta = line.status ? statusMeta[line.status] : null;
          return (
            <li key={line.id} className="flex items-center gap-2" data-status={line.status}>
              <span aria-hidden="true" className="text-matrix">
                &gt;
              </span>
              <span className="min-w-0 flex-1 truncate text-ink/85">{line.text}</span>
              {line.meta ? (
                <span className="shrink-0 text-2xs tabular-nums text-mute">{line.meta}</span>
              ) : null}
              {meta ? (
                <Badge variant={meta.badge} className="shrink-0">
                  {meta.label}
                </Badge>
              ) : null}
            </li>
          );
        })}

        {!done ? (
          <li className="flex items-center gap-2 text-mute">
            <span aria-hidden="true" className="text-matrix">
              &gt;
            </span>
            <Cursor />
          </li>
        ) : null}
      </ol>

      <div className="px-3">
        <ProgressBar
          label="démarrage"
          appearance="segments"
          segments={20}
          value={revealed}
          max={Math.max(1, lines.length)}
        />
      </div>

      <footer className="flex items-center gap-2 px-3 py-2">
        <span className="text-2xs text-mute">
          {revealed}/{lines.length} modules
        </span>

        {done ? (
          <span className="ml-auto flex items-center gap-1 text-2xs text-matrix">
            système prêt <Cursor />
          </span>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto"
            onClick={skip}
            iconLeft={<Icon icon={SkipForward} size="xs" />}
          >
            {skipLabel}
          </Button>
        )}
      </footer>
    </section>
  );
}
