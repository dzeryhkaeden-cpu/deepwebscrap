import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const GLYPHS = ['|', '/', '-', '\\'] as const;

const sizeStyles = {
  sm: 'text-sm',
  md: 'text-base',
  lg: 'text-xl',
} as const;

export type SpinnerSize = keyof typeof sizeStyles;
export type SpinnerVariant = 'glyph' | 'bar';

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  /** Taille du glyphe / de la barre. */
  size?: SpinnerSize;
  /** `glyph` alterne | / - \, `bar` affiche un bloc clignotant. */
  variant?: SpinnerVariant;
  /** Texte lu par les lecteurs d'écran (jamais affiché). */
  label?: string;
}

/**
 * Indicateur de chargement terminal. L'animation est coupée par
 * `prefers-reduced-motion` ou `[data-reduced-motion="true"]` (globals.css),
 * le glyphe restant alors sur `|`.
 */
export function Spinner({
  size = 'md',
  variant = 'glyph',
  label = 'Chargement en cours',
  className,
  ...props
}: SpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex items-center justify-center leading-none text-matrix',
        sizeStyles[size],
        className,
      )}
      {...props}
    >
      <span className="sr-only">{label}</span>
      {variant === 'glyph' ? (
        <span aria-hidden="true" className="inline-grid">
          {GLYPHS.map((glyph) => (
            <span key={glyph} className="dws-spinner__frame">
              {glyph}
            </span>
          ))}
        </span>
      ) : (
        <span
          aria-hidden="true"
          className="inline-block h-[0.9em] w-[0.5em] animate-caret bg-matrix"
        />
      )}
    </span>
  );
}
