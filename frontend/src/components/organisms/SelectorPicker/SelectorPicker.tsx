import { useMemo, useState, type FormEvent } from 'react';
import { ListFilter, Plus, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge, Button, Checkbox, Cursor, Icon, Input } from '@/components/atoms';

export interface SelectorCandidate {
  id: string;
  label: string;
  /** Sélecteur CSS proposé. */
  selector: string;
  /** Nombre d'éléments correspondants détectés sur la page. */
  matches: number;
  sample?: string;
}

/** Garde-fou simple : refuse les sélecteurs vides ou manifestement invalides. */
export function isValidSelector(selector: string): boolean {
  const trimmed = selector.trim();
  if (trimmed.length === 0) return false;
  if (/[;{}]/.test(trimmed)) return false;
  if (typeof document === 'undefined') return true;
  try {
    document.querySelector(trimmed);
    return true;
  } catch {
    return false;
  }
}

export interface SelectorPickerProps {
  candidates: readonly SelectorCandidate[];
  /** Sélection contrôlée (sélecteurs). */
  selected?: readonly string[];
  defaultSelected?: readonly string[];
  onToggle?: (selector: string, selected: boolean) => void;
  onChange?: (selected: string[]) => void;
  /** Autorise la saisie manuelle d'un sélecteur. */
  allowManual?: boolean;
  maxSelected?: number;
  title?: string;
  className?: string;
}

const numberFormat = new Intl.NumberFormat('fr-FR');

/** Choix des sélecteurs CSS : recherche, sélection multiple, ajout manuel. */
export function SelectorPicker({
  candidates,
  selected,
  defaultSelected = [],
  onToggle,
  onChange,
  allowManual = true,
  maxSelected = 8,
  title = 'sélecteurs',
  className,
}: SelectorPickerProps) {
  const [inner, setInner] = useState<string[]>([...defaultSelected]);
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState('');
  const [error, setError] = useState<string | null>(null);

  const current = selected ? [...selected] : inner;

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return candidates;
    return candidates.filter(
      (candidate) =>
        candidate.label.toLowerCase().includes(needle) ||
        candidate.selector.toLowerCase().includes(needle),
    );
  }, [candidates, query]);

  const manual = current.filter(
    (selector) => !candidates.some((candidate) => candidate.selector === selector),
  );

  const totalMatches = candidates.reduce(
    (sum, candidate) => (current.includes(candidate.selector) ? sum + candidate.matches : sum),
    0,
  );

  const commit = (next: string[]): void => {
    if (!selected) setInner(next);
    onChange?.(next);
  };

  const toggle = (selector: string): void => {
    const isSelected = current.includes(selector);
    if (!isSelected && current.length >= maxSelected) {
      setError(`Maximum ${maxSelected} sélecteurs.`);
      return;
    }
    setError(null);
    commit(
      isSelected
        ? current.filter((entry) => entry !== selector)
        : [...current, selector],
    );
    onToggle?.(selector, !isSelected);
  };

  const selectAllVisible = (): void => {
    const next = [...current];
    for (const candidate of visible) {
      if (next.length >= maxSelected) break;
      if (!next.includes(candidate.selector)) next.push(candidate.selector);
    }
    if (next.length >= maxSelected && visible.some((c) => !next.includes(c.selector))) {
      setError(`Maximum ${maxSelected} sélecteurs.`);
    } else {
      setError(null);
    }
    commit(next);
  };

  const addManual = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const selector = draft.trim();
    if (!isValidSelector(selector)) {
      setError('Sélecteur CSS invalide.');
      return;
    }
    if (current.includes(selector)) {
      setError('Sélecteur déjà sélectionné.');
      return;
    }
    if (current.length >= maxSelected) {
      setError(`Maximum ${maxSelected} sélecteurs.`);
      return;
    }
    setError(null);
    setDraft('');
    commit([...current, selector]);
    onToggle?.(selector, true);
  };

  return (
    <section
      aria-label="Sélecteurs"
      className={cn('flex w-full flex-col rounded border border-line bg-surface', className)}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <Icon icon={ListFilter} size="sm" color="matrix" />
        <h2 className="font-mono text-xs uppercase tracking-terminal text-ink">{title}</h2>
        <Badge variant="info" className="ml-auto">
          {current.length}/{maxSelected}
        </Badge>
      </header>

      <div className="flex flex-col gap-2 p-3">
        <Input
          aria-label="Filtrer les sélecteurs"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Filtrer par nom ou sélecteur…"
          iconLeft={<Icon icon={Search} size="sm" />}
        />

        <p aria-live="polite" className="font-mono text-2xs text-mute">
          {current.length} sélecteur{current.length > 1 ? 's' : ''} ·{' '}
          {numberFormat.format(totalMatches)} correspondance{totalMatches > 1 ? 's' : ''}
        </p>

        {visible.length === 0 ? (
          <p className="flex items-center gap-1 border border-dashed border-line px-2.5 py-3 font-mono text-xs text-mute">
            aucun sélecteur ne correspond <Cursor />
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line/60 border border-line">
            {visible.map((candidate) => {
              const checked = current.includes(candidate.selector);
              return (
                <li key={candidate.id} className="flex items-start gap-2 px-2.5 py-2">
                  <Checkbox
                    checked={checked}
                    onChange={() => toggle(candidate.selector)}
                    label={
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-xs text-ink">{candidate.label}</span>
                        <code className="truncate font-mono text-2xs text-cyan">
                          {candidate.selector}
                        </code>
                        {candidate.sample ? (
                          <span className="truncate font-mono text-2xs text-mute">
                            « {candidate.sample} »
                          </span>
                        ) : null}
                      </span>
                    }
                  />
                  <Badge
                    variant={candidate.matches > 0 ? 'neutral' : 'warning'}
                    className="ml-auto shrink-0"
                  >
                    {numberFormat.format(candidate.matches)} él.
                  </Badge>
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex flex-wrap gap-1.5">
          <Button variant="secondary" size="sm" onClick={selectAllVisible}>
            tout sélectionner
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setError(null);
              commit([]);
            }}
            disabled={current.length === 0}
          >
            tout effacer
          </Button>
        </div>

        {manual.length > 0 ? (
          <div className="border border-line bg-surface-2 p-2">
            <p className="font-mono text-2xs uppercase tracking-terminal text-mute">
              ajoutés manuellement
            </p>
            <ul className="mt-1 flex flex-wrap gap-1">
              {manual.map((selector) => (
                <li key={selector}>
                  <button
                    type="button"
                    onClick={() => toggle(selector)}
                    aria-label={`Retirer le sélecteur ${selector}`}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-sm border border-cyan/50 bg-cyan/10 px-1.5 py-0.5',
                      'font-mono text-2xs text-cyan',
                      'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
                    )}
                  >
                    <code>{selector}</code>
                    <Icon icon={X} size="xs" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {allowManual ? (
          <form onSubmit={addManual} className="flex items-end gap-2" noValidate>
            <Input
              aria-label="Sélecteur personnalisé"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setError(null);
              }}
              placeholder=".price > span"
              iconLeft={<Icon icon={Plus} size="sm" />}
              error={Boolean(error)}
              spellCheck={false}
              containerClassName="flex-1"
            />
            <Button type="submit" size="sm" variant="secondary">
              ajouter
            </Button>
          </form>
        ) : null}

        {error ? (
          <p role="alert" className="font-mono text-2xs text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </section>
  );
}
