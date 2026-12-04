import { useCallback, useEffect, useRef, useState, type FocusEvent } from 'react';
import type { LucideIcon } from 'lucide-react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/atoms';

export const TOAST_EXIT_MS = 140;

const variantStyles = {
  success: { border: 'border-matrix/70', text: 'text-matrix', icon: CheckCircle2 },
  info: { border: 'border-cyan/70', text: 'text-cyan', icon: Info },
  warning: { border: 'border-amber/70', text: 'text-amber', icon: AlertTriangle },
  error: { border: 'border-danger/70', text: 'text-danger', icon: XCircle },
} satisfies Record<string, { border: string; text: string; icon: LucideIcon }>;

export type ToastVariant = keyof typeof variantStyles;

export interface ToastItemProps {
  variant?: ToastVariant;
  title: string;
  description?: string;
  /** Durée d'auto-dismiss en ms ; 0 désactive la fermeture automatique. */
  duration?: number;
  onClose?: () => void;
  className?: string;
}

/**
 * Notification terminal. La barre de progression et le timer se mettent en
 * pause au survol ou au focus clavier ; `role="alert"` est réservé aux erreurs.
 */
export function ToastItem({
  variant = 'info',
  title,
  description,
  duration = 5000,
  onClose,
  className,
}: ToastItemProps) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);

  const closeRef = useRef(onClose);
  const remainingRef = useRef(duration);
  const startedAtRef = useRef(0);
  const dismissTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const exitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  closeRef.current = onClose;

  const beginExit = useCallback((): void => {
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    setExiting(true);
    if (exitTimerRef.current !== null) clearTimeout(exitTimerRef.current);
    exitTimerRef.current = setTimeout(() => {
      exitTimerRef.current = null;
      closeRef.current?.();
    }, TOAST_EXIT_MS);
  }, []);

  const startDismiss = useCallback(
    (ms: number): void => {
      startedAtRef.current = Date.now();
      dismissTimerRef.current = setTimeout(() => {
        dismissTimerRef.current = null;
        beginExit();
      }, ms);
    },
    [beginExit],
  );

  useEffect(() => {
    if (duration > 0) startDismiss(duration);
    return () => {
      if (dismissTimerRef.current !== null) clearTimeout(dismissTimerRef.current);
      if (exitTimerRef.current !== null) clearTimeout(exitTimerRef.current);
    };
  }, [duration, startDismiss]);

  const pause = (): void => {
    if (exiting) return;
    if (dismissTimerRef.current !== null) {
      clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
      const elapsed = Date.now() - startedAtRef.current;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
    }
    setPaused(true);
  };

  const resume = (): void => {
    if (exiting) return;
    setPaused(false);
    if (
      dismissTimerRef.current === null &&
      remainingRef.current > 0 &&
      exitTimerRef.current === null
    ) {
      startDismiss(remainingRef.current);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>): void => {
    const next = event.relatedTarget;
    if (!(next instanceof Node) || !event.currentTarget.contains(next)) resume();
  };

  const style = variantStyles[variant];
  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      data-variant={variant}
      data-state={exiting ? 'closed' : 'open'}
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={handleBlur}
      className={cn(
        'dws-toast relative w-full overflow-hidden rounded border border-line border-l-2 bg-surface',
        'p-3 pr-9 shadow-panel',
        style.border,
        style.text,
        exiting && 'dws-toast--exiting',
        className,
      )}
    >
      <div className="flex items-start gap-2">
        <Icon icon={style.icon} size="sm" className="mt-0.5" />
        <div className="min-w-0 flex-1">
          <p className="font-mono text-xs font-semibold uppercase tracking-terminal text-ink">
            {title}
          </p>
          {description ? (
            <p className="mt-1 font-mono text-2xs leading-relaxed text-mute">{description}</p>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        onClick={beginExit}
        aria-label="Fermer la notification"
        className={cn(
          'absolute right-2 top-2 rounded-sm p-0.5 text-mute',
          'transition-colors duration-fast hover:text-ink',
          'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
        )}
      >
        <Icon icon={X} size="sm" />
      </button>

      {duration > 0 ? (
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 bg-line">
          <div
            data-testid="toast-progress"
            className="h-full origin-left bg-current"
            style={{
              animation: `dws-toast-progress ${duration}ms linear forwards`,
              animationPlayState: paused || exiting ? 'paused' : 'running',
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
