import { useEffect, useRef } from 'react';

export interface HotkeyBinding {
  /** Combinaisons acceptées, ex. `['ctrl+k', 'mod+k', 'escape']`. */
  keys: string[];
  handler: (event: KeyboardEvent) => void;
  /** `true` par défaut : empêche le comportement du navigateur. */
  preventDefault?: boolean;
  /** `true` par défaut : les raccourcis globaux ignorent les champs de saisie. */
  allowInInputs?: boolean;
  enabled?: boolean;
}

export interface UseHotkeysOptions {
  /** `window` par défaut ; `false` désactive tous les raccourcis. */
  enabled?: boolean;
  /** Cible de l'écouteur ; `window` si absent. */
  target?: HTMLElement | null | 'window' | 'document';
}

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

/** Normalise une combinaison (`Mod+K`, `Ctrl + K`, `Escape`). */
export function normalizeCombo(combo: string): string {
  const parts = combo
    .toLowerCase()
    .split('+')
    .map((part) => part.trim())
    .filter(Boolean);

  const modifiers = new Set<string>();
  let key = '';

  for (const part of parts) {
    if (part === 'ctrl' || part === 'control') modifiers.add('ctrl');
    else if (part === 'meta' || part === 'cmd' || part === 'command') modifiers.add('meta');
    else if (part === 'alt' || part === 'option') modifiers.add('alt');
    else if (part === 'shift') modifiers.add('shift');
    else if (part === 'mod') {
      modifiers.add('ctrl');
      modifiers.add('meta');
    } else key = part;
  }

  return `${['ctrl', 'meta', 'alt', 'shift'].filter((m) => modifiers.has(m)).join('+')}|${key}`;
}

function eventCombo(event: KeyboardEvent): string {
  const key = event.key.toLowerCase();
  const modifiers = [
    event.ctrlKey ? 'ctrl' : '',
    event.metaKey ? 'meta' : '',
    event.altKey ? 'alt' : '',
    event.shiftKey ? 'shift' : '',
  ]
    .filter(Boolean)
    .join('+');

  return `${modifiers}|${key}`;
}

/**
 * Raccourcis clavier globaux (Ctrl+K, Échap, `/`…). Les combinaisons sont
 * comparées après normalisation ; les champs de saisie sont ignorés sauf
 * `allowInInputs`.
 */
export function useHotkeys(
  bindings: HotkeyBinding[],
  { enabled = true, target }: UseHotkeysOptions = {},
): void {
  const bindingsRef = useRef(bindings);
  bindingsRef.current = bindings;

  useEffect(() => {
    if (!enabled) return;

    let element: HTMLElement | Window = window;
    if (target === 'document') element = document as unknown as HTMLElement;
    else if (target && target !== 'window') element = target;

    const listener = (raw: Event): void => {
      const event = raw as KeyboardEvent;
      if (event.defaultPrevented) return;
      const combo = eventCombo(event);

      for (const binding of bindingsRef.current) {
        if (binding.enabled === false) continue;
        if (isEditable(event.target) && binding.allowInInputs !== true) continue;
        const matched = binding.keys.some((keys) => {
          const normalized = normalizeCombo(keys);
          // `mod` accepte ctrl OU meta : on teste les deux formes.
          if (normalized.startsWith('ctrl+meta|') || normalized.startsWith('meta+ctrl|')) {
            const [, key] = normalized.split('|');
            return event.key.toLowerCase() === key && (event.ctrlKey || event.metaKey);
          }
          return normalized === combo;
        });
        if (!matched) continue;

        if (binding.preventDefault !== false) event.preventDefault();
        binding.handler(event);
        return;
      }
    };

    element.addEventListener('keydown', listener);
    return () => element.removeEventListener('keydown', listener);
  }, [enabled, target]);
}
