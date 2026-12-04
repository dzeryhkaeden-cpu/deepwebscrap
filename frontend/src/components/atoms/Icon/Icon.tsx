import type { ComponentPropsWithoutRef } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

const sizeMap = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
} as const;

const colorMap = {
  matrix: 'text-matrix',
  cyan: 'text-cyan',
  amber: 'text-amber',
  danger: 'text-danger',
  ink: 'text-ink',
  mute: 'text-mute',
} as const;

export type IconSize = keyof typeof sizeMap;
export type IconColor = keyof typeof colorMap;

export interface IconProps extends Omit<ComponentPropsWithoutRef<'svg'>, 'color'> {
  /** Composant lucide-react à afficher. */
  icon: LucideIcon;
  size?: IconSize;
  /** Couleur issue des tokens du thème. */
  color?: IconColor;
  /** Si fourni, l'icône devient signifiante (role="img" + aria-label). */
  title?: string;
  strokeWidth?: number;
}

/**
 * Enveloppe unique pour toutes les icônes : taille, couleur tokenisée et
 * sémantique. Décorative par défaut (`aria-hidden`), signifiante si `title`.
 */
export function Icon({
  icon: Glyph,
  size = 'md',
  color = 'ink',
  title,
  className,
  strokeWidth = 1.75,
  ...props
}: IconProps) {
  const decorative = !title;

  return (
    <Glyph
      {...props}
      size={sizeMap[size]}
      strokeWidth={strokeWidth}
      focusable="false"
      aria-hidden={decorative || undefined}
      aria-label={title}
      role={title ? 'img' : undefined}
      className={cn('shrink-0', colorMap[color], className)}
    />
  );
}
