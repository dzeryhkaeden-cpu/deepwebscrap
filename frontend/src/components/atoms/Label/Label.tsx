import { forwardRef, type LabelHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  /** Ajoute un astérisque visuel + « (obligatoire) » pour les lecteurs d'écran. */
  required?: boolean;
  muted?: boolean;
}

export const Label = forwardRef<HTMLLabelElement, LabelProps>(function Label(
  { className, required = false, muted = false, children, ...props },
  ref,
) {
  return (
    <label
      {...props}
      ref={ref}
      className={cn(
        'inline-flex items-center gap-1 font-mono text-2xs uppercase tracking-terminal',
        muted ? 'text-mute' : 'text-ink/80',
        'cursor-pointer',
        className,
      )}
    >
      {children}
      {required ? (
        <>
          <span aria-hidden="true" className="text-danger">
            *
          </span>
          <span className="sr-only"> (obligatoire)</span>
        </>
      ) : null}
    </label>
  );
});

Label.displayName = 'Label';
