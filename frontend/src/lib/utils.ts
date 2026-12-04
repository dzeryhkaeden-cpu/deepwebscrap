import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Fusionne les classes conditionnelles puis déduplique les utilitaires Tailwind. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Anneau de focus commun à tous les contrôles interactifs.
 * Utilise le token `--dws-focus-ring` (2 px matrix + halo) défini à l'étape 1.
 */
export const focusRing =
  'outline-none focus-visible:shadow-[var(--dws-focus-ring)] focus-visible:relative focus-visible:z-10';

/** Joint des classes en ignorant les valeurs falsy (raccourci interne aux atomes). */
export function classes(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}
