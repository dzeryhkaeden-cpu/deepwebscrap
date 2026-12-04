import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon, Input, Kbd, Spinner } from '@/components/atoms';

export interface SearchBarProps {
  /** Valeur contrôlée (optionnelle). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /** Appelé après le debounce, ou immédiatement (Entrée, Échap, clear). */
  onSearch?: (value: string) => void;
  debounceMs?: number;
  loading?: boolean;
  /** Touche de focus global, affichée en Kbd quand le champ est vide. */
  shortcut?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}

/**
 * Barre de recherche terminal : loupe, debounce, clear, raccourci `/`.
 * Échap vide le champ, Entrée force la recherche immédiate.
 */
export const SearchBar = forwardRef<HTMLInputElement, SearchBarProps>(function SearchBar(
  {
    value,
    defaultValue = '',
    onValueChange,
    onSearch,
    debounceMs = 300,
    loading = false,
    shortcut = '/',
    placeholder = 'Rechercher…',
    disabled = false,
    className,
    'aria-label': ariaLabel = 'Rechercher',
  },
  ref,
) {
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef(onSearch);
  const [uncontrolled, setUncontrolled] = useState(defaultValue);
  const [focused, setFocused] = useState(false);

  searchRef.current = onSearch;

  const isControlled = value !== undefined;
  const current = isControlled ? value : uncontrolled;

  useImperativeHandle(ref, () => inputRef.current as HTMLInputElement);

  const clearTimer = (): void => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => clearTimer, []);

  const scheduleSearch = (next: string, immediate = false): void => {
    clearTimer();
    if (immediate || debounceMs <= 0) {
      searchRef.current?.(next);
      return;
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      searchRef.current?.(next);
    }, debounceMs);
  };

  const updateValue = (next: string): void => {
    if (!isControlled) setUncontrolled(next);
    onValueChange?.(next);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    updateValue(event.target.value);
    scheduleSearch(event.target.value);
  };

  const clear = (): void => {
    updateValue('');
    clearTimer();
    searchRef.current?.('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      clear();
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      scheduleSearch(current, true);
    }
  };

  useEffect(() => {
    const onGlobalKeyDown = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== shortcut) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      event.preventDefault();
      inputRef.current?.focus();
    };

    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [shortcut]);

  return (
    <div className={cn('relative w-full', className)}>
      <Input
        ref={inputRef}
        type="search"
        value={current}
        onChange={handleChange}
        onKeyDown={handleKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        containerClassName="pr-20"
        iconLeft={<Icon icon={Search} size="sm" />}
      />

      <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center gap-1.5">
        {loading ? <Spinner size="sm" label="Recherche en cours" /> : null}

        {current.length > 0 ? (
          <button
            type="button"
            onClick={clear}
            aria-label="Effacer la recherche"
            disabled={disabled}
            className={cn(
              'pointer-events-auto flex items-center rounded-sm p-0.5 text-mute',
              'transition-colors duration-fast hover:text-danger',
              'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
            )}
          >
            <Icon icon={X} size="sm" />
          </button>
        ) : shortcut && !focused ? (
          <Kbd keys={[shortcut]} size="sm" className="opacity-70" />
        ) : null}
      </div>
    </div>
  );
});

SearchBar.displayName = 'SearchBar';
