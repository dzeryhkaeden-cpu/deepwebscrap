import { useEffect, useState } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function readPreference(): boolean {
  if (typeof window === 'undefined') return false;
  const media = window.matchMedia?.(QUERY)?.matches ?? false;
  const override = document.documentElement.dataset.reducedMotion === 'true';
  return media || override;
}

/**
 * `true` si l'utilisateur (ou l'application via `data-reduced-motion="true"`)
 * demande moins de mouvement. Se met à jour à chaud : changement système ou
 * bascule de l'attribut sur `<html>`.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean>(readPreference);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = (): void => setReduced(readPreference());
    const media = window.matchMedia?.(QUERY);

    media?.addEventListener?.('change', update);

    const observer =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(update)
        : null;
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-reduced-motion'],
    });

    return () => {
      media?.removeEventListener?.('change', update);
      observer?.disconnect();
    };
  }, []);

  return reduced;
}
