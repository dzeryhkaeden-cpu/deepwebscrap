import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface CursorProps extends HTMLAttributes<HTMLSpanElement> {
  /** `inline` suit le texte, `block` occupe sa propre ligne. */
  as?: 'inline' | 'block';
  char?: string;
}

/**
 * Curseur bloc clignotant. Purement décoratif (`aria-hidden`) : il ne doit
 * jamais être la seule indication d'un état. Fixe (non clignotant) si
 * `prefers-reduced-motion` ou `[data-reduced-motion="true"]`.
 */
export function Cursor({ as = 'inline', char = '▌', className, ...props }: CursorProps) {
  return (
    <span
      {...props}
      aria-hidden="true"
      className={cn(
        'animate-caret select-none font-mono leading-none text-matrix',
        as === 'inline' ? 'inline-block' : 'block',
        className,
      )}
    >
      {char}
    </span>
  );
}
