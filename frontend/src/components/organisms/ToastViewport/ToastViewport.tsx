import { AnimatePresence, motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { ToastItem } from '@/components/molecules';
import { useReducedMotion } from '@/hooks';
import { useToastStore, type ToastMessage } from '@/store/toastStore';

export const TOAST_POSITIONS = [
  'top-right',
  'top-left',
  'bottom-right',
  'bottom-left',
] as const;

export type ToastPosition = (typeof TOAST_POSITIONS)[number];

const positionStyles: Record<ToastPosition, string> = {
  'top-right': 'right-3 top-3 items-end',
  'top-left': 'left-3 top-3 items-start',
  'bottom-right': 'right-3 bottom-3 items-end',
  'bottom-left': 'left-3 bottom-3 items-start',
};

export interface ToastViewportProps {
  /** Notifications fournies par le parent ; sinon celles du `toastStore`. */
  toasts?: readonly ToastMessage[];
  onDismiss?: (id: string) => void;
  position?: ToastPosition;
  /** Nombre maximal affiché (les plus récentes). */
  limit?: number;
  label?: string;
  className?: string;
}

/**
 * Zone d'affichage des notifications. Par défaut branchée sur `toastStore` ;
 * `toasts`/`onDismiss` permettent de la piloter entièrement par props.
 * Chaque ToastItem gère son propre `aria-live` et son minuteur.
 */
export function ToastViewport({
  toasts,
  onDismiss,
  position = 'bottom-right',
  limit,
  label = 'Notifications',
  className,
}: ToastViewportProps) {
  const reduced = useReducedMotion();
  const storeToasts = useToastStore((state) => state.toasts);
  const dismissToast = useToastStore((state) => state.dismissToast);

  const source = toasts ?? storeToasts;
  const visible = typeof limit === 'number' ? source.slice(-Math.max(1, limit)) : source;

  if (visible.length === 0) return null;

  const dismiss = (id: string): void => {
    if (toasts) {
      onDismiss?.(id);
      return;
    }
    dismissToast(id);
    onDismiss?.(id);
  };

  return (
    <section
      aria-label={label}
      className={cn(
        'pointer-events-none fixed z-[var(--dws-z-toast)] flex w-[min(360px,calc(100vw-1.5rem))] flex-col gap-2',
        positionStyles[position],
        className,
      )}
    >
      <ol className="flex w-full flex-col gap-2">
        <AnimatePresence initial={false}>
          {visible.map((toast) => (
            <motion.li
              key={toast.id}
              layout={!reduced}
              initial={reduced ? false : { opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? undefined : { opacity: 0, x: 12 }}
              transition={{ duration: reduced ? 0 : 0.16 }}
              className="pointer-events-auto"
            >
              <ToastItem
                variant={toast.variant}
                title={toast.title}
                description={toast.description}
                duration={toast.duration}
                onClose={() => dismiss(toast.id)}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}
