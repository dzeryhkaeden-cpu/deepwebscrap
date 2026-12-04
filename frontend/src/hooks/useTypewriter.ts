import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from './useReducedMotion';

export interface UseTypewriterOptions {
  /** Délai entre deux caractères (ms). `0` affiche immédiatement. */
  speed?: number;
  /** Délai avant le premier caractère (ms). */
  startDelay?: number;
  /** Permet de couper l'effet sans changer les préférences utilisateur. */
  enabled?: boolean;
  onComplete?: () => void;
}

export interface TypewriterState {
  /** Portion du texte déjà « tapée ». */
  text: string;
  done: boolean;
  /** Affiche immédiatement la totalité du texte. */
  skip: () => void;
}

/**
 * Effet machine à écrire, purement visuel. Instantané si le mouvement est
 * réduit ou si `enabled` vaut `false` (le texte complet reste lisible).
 */
export function useTypewriter(
  text: string,
  { speed = 26, startDelay = 0, enabled = true, onComplete }: UseTypewriterOptions = {},
): TypewriterState {
  const reduced = useReducedMotion();
  const instant = !enabled || reduced || speed <= 0;
  const [count, setCount] = useState<number>(() => (instant ? text.length : 0));

  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const firedRef = useRef(false);

  useEffect(() => {
    firedRef.current = false;

    if (instant) {
      setCount(text.length);
      if (!firedRef.current) {
        firedRef.current = true;
        completeRef.current?.();
      }
      return;
    }

    setCount(0);
    let index = 0;
    let interval: ReturnType<typeof setInterval> | null = null;

    const delay = setTimeout(() => {
      interval = setInterval(() => {
        index += 1;
        setCount(index);
        if (index >= text.length) {
          if (interval !== null) clearInterval(interval);
          interval = null;
          if (!firedRef.current) {
            firedRef.current = true;
            completeRef.current?.();
          }
        }
      }, speed);
    }, startDelay);

    return () => {
      clearTimeout(delay);
      if (interval !== null) clearInterval(interval);
    };
  }, [text, speed, startDelay, instant]);

  const skip = useCallback((): void => {
    setCount(text.length);
    if (!firedRef.current) {
      firedRef.current = true;
      completeRef.current?.();
    }
  }, [text.length]);

  return {
    text: text.slice(0, Math.min(count, text.length)),
    done: count >= text.length,
    skip,
  };
}
