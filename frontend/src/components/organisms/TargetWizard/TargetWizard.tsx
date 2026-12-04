import { useId, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Crosshair,
  Globe,
  ListFilter,
  Settings2,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Badge,
  Button,
  Divider,
  Icon,
  Input,
  Toggle,
} from '@/components/atoms';
import { FormField, ProgressBar } from '@/components/molecules';

export interface TargetDraft {
  name: string;
  url: string;
  listSelector: string;
  itemSelector: string;
  depth: number;
  concurrency: number;
  useProxy: boolean;
}

export const EMPTY_TARGET_DRAFT: TargetDraft = {
  name: '',
  url: '',
  listSelector: '',
  itemSelector: '',
  depth: 3,
  concurrency: 4,
  useProxy: true,
};

interface StepMeta {
  id: string;
  label: string;
  icon: LucideIcon;
}

export const TARGET_WIZARD_STEPS: readonly StepMeta[] = [
  { id: 'target', label: 'cible', icon: Globe },
  { id: 'selectors', label: 'sélecteurs', icon: ListFilter },
  { id: 'options', label: 'options', icon: Settings2 },
  { id: 'review', label: 'récapitulatif', icon: Check },
];

export type FieldErrors = Partial<Record<keyof TargetDraft, string>>;

const URL_PATTERN = /^(https?:\/\/[^\s]+|[a-z0-9-]+\.onion(\/[^\s]*)?)$/i;

/** Valide l'étape courante ; renvoie les messages d'erreur par champ. */
export function validateTargetStep(step: number, values: TargetDraft): FieldErrors {
  const errors: FieldErrors = {};

  if (step === 0) {
    if (values.name.trim().length < 3) {
      errors.name = 'Le nom doit contenir au moins 3 caractères.';
    }
    if (!URL_PATTERN.test(values.url.trim())) {
      errors.url = 'URL invalide : http(s)://… ou une adresse .onion attendue.';
    }
  }

  if (step === 1) {
    if (values.listSelector.trim().length === 0) {
      errors.listSelector = 'Un sélecteur de liste est requis.';
    }
    if (values.itemSelector.trim().length === 0) {
      errors.itemSelector = 'Un sélecteur d’élément est requis.';
    }
  }

  if (step === 2) {
    if (!Number.isFinite(values.depth) || values.depth < 1 || values.depth > 20) {
      errors.depth = 'La profondeur doit être comprise entre 1 et 20.';
    }
    if (!Number.isFinite(values.concurrency) || values.concurrency < 1 || values.concurrency > 32) {
      errors.concurrency = 'La concurrence doit être comprise entre 1 et 32.';
    }
  }

  return errors;
}

export interface TargetWizardProps {
  initialValues?: Partial<TargetDraft>;
  /** Étape contrôlée (0-3). */
  step?: number;
  defaultStep?: number;
  onStepChange?: (step: number, values: TargetDraft) => void;
  onChange?: (values: TargetDraft) => void;
  onSubmit?: (values: TargetDraft) => void;
  onCancel?: () => void;
  submitting?: boolean;
  title?: string;
  className?: string;
}

/**
 * Assistant de création de cible en 4 étapes : validation par étape,
 * navigation clavier (formulaire natif), récapitulatif avant envoi.
 * Aucun appel réseau : la soumission remonte les valeurs au parent.
 */
export function TargetWizard({
  initialValues,
  step,
  defaultStep = 0,
  onStepChange,
  onChange,
  onSubmit,
  onCancel,
  submitting = false,
  title = 'nouvelle cible',
  className,
}: TargetWizardProps) {
  const headingId = useId();
  const [values, setValues] = useState<TargetDraft>({
    ...EMPTY_TARGET_DRAFT,
    ...initialValues,
  });
  const [innerStep, setInnerStep] = useState(defaultStep);
  const [errors, setErrors] = useState<FieldErrors>({});

  const current = Math.min(TARGET_WIZARD_STEPS.length - 1, Math.max(0, step ?? innerStep));
  const meta = TARGET_WIZARD_STEPS[current] ?? {
    id: 'target',
    label: 'cible',
    icon: Globe,
  };
  const isLast = current === TARGET_WIZARD_STEPS.length - 1;

  const update = <K extends keyof TargetDraft>(key: K, value: TargetDraft[K]): void => {
    const next = { ...values, [key]: value };
    setValues(next);
    setErrors((previous) => ({ ...previous, [key]: undefined }));
    onChange?.(next);
  };

  const goTo = (nextStep: number): void => {
    if (step === undefined) setInnerStep(nextStep);
    setErrors({});
    onStepChange?.(nextStep, values);
  };

  const handleNext = (): void => {
    const found = validateTargetStep(current, values);
    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }
    goTo(current + 1);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    if (!isLast) {
      handleNext();
      return;
    }
    for (let index = 0; index < TARGET_WIZARD_STEPS.length - 1; index += 1) {
      const found = validateTargetStep(index, values);
      if (Object.keys(found).length > 0) {
        setErrors(found);
        goTo(index);
        return;
      }
    }
    onSubmit?.(values);
  };

  return (
    <section
      aria-labelledby={headingId}
      className={cn('flex w-full flex-col rounded border border-line bg-surface', className)}
    >
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
        <Icon icon={Crosshair} size="sm" color="matrix" />
        <h2
          id={headingId}
          className="font-mono text-xs uppercase tracking-terminal text-ink"
        >
          {title}
        </h2>
        <Badge variant="info" className="ml-auto">
          étape {current + 1}/{TARGET_WIZARD_STEPS.length}
        </Badge>
      </header>

      <ol aria-label="Étapes de création" className="flex flex-wrap gap-1 px-3 py-2">
        {TARGET_WIZARD_STEPS.map((entry, index) => {
          const active = index === current;
          const done = index < current;
          return (
            <li
              key={entry.id}
              aria-current={active ? 'step' : undefined}
              data-state={active ? 'active' : done ? 'done' : 'todo'}
              className={cn(
                'flex items-center gap-1 rounded-sm border px-1.5 py-0.5',
                'font-mono text-2xs uppercase tracking-terminal',
                active
                  ? 'border-matrix/60 bg-matrix/10 text-matrix'
                  : done
                    ? 'border-line text-ink/70'
                    : 'border-transparent text-mute',
              )}
            >
              <Icon icon={done ? Check : entry.icon} size="xs" />
              <span>{entry.label}</span>
            </li>
          );
        })}
      </ol>

      <ProgressBar
        label="avancement"
        showValue={false}
        appearance="line"
        value={current + 1}
        max={TARGET_WIZARD_STEPS.length}
        className="px-3"
      />

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3 p-3">
        {current === 0 ? (
          <>
            <FormField label="Nom de la cible" required error={errors.name}>
              <Input
                value={values.name}
                onChange={(event) => update('name', event.target.value)}
                placeholder="market nv-01"
                autoComplete="off"
              />
            </FormField>
            <FormField
              label="URL de départ"
              required
              error={errors.url}
              description="Adresse http(s) ou domaine .onion accessible via Tor."
            >
              <Input
                value={values.url}
                onChange={(event) => update('url', event.target.value)}
                placeholder="https://nv-01.onion/market"
                prompt
                autoComplete="off"
                spellCheck={false}
              />
            </FormField>
          </>
        ) : null}

        {current === 1 ? (
          <>
            <FormField
              label="Sélecteur de liste"
              required
              error={errors.listSelector}
              description="Conteneur des résultats répétés (ex. .product-card)."
            >
              <Input
                value={values.listSelector}
                onChange={(event) => update('listSelector', event.target.value)}
                placeholder="div.product-card"
                spellCheck={false}
              />
            </FormField>
            <FormField
              label="Sélecteur d’élément"
              required
              error={errors.itemSelector}
              description="Élément extrait dans chaque résultat (ex. h2.title)."
            >
              <Input
                value={values.itemSelector}
                onChange={(event) => update('itemSelector', event.target.value)}
                placeholder="h2.title"
                spellCheck={false}
              />
            </FormField>
          </>
        ) : null}

        {current === 2 ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Profondeur" error={errors.depth}>
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={values.depth}
                  onChange={(event) => update('depth', Number(event.target.value))}
                />
              </FormField>
              <FormField label="Concurrence" error={errors.concurrency}>
                <Input
                  type="number"
                  min={1}
                  max={32}
                  value={values.concurrency}
                  onChange={(event) => update('concurrency', Number(event.target.value))}
                />
              </FormField>
            </div>
            <div className="flex items-center justify-between gap-3 border border-line px-2.5 py-2">
              <Toggle
                checked={values.useProxy}
                onCheckedChange={(checked) => update('useProxy', checked)}
                label="utiliser les proxies"
              />
              <span className="font-mono text-2xs text-mute">
                rotation automatique par requête
              </span>
            </div>
          </>
        ) : null}

        {current === 3 ? (
          <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 font-mono text-xs">
            <dt className="text-2xs uppercase tracking-terminal text-mute">nom</dt>
            <dd className="truncate text-ink">{values.name}</dd>
            <dt className="text-2xs uppercase tracking-terminal text-mute">url</dt>
            <dd className="truncate text-cyan">{values.url}</dd>
            <dt className="text-2xs uppercase tracking-terminal text-mute">liste</dt>
            <dd className="truncate text-ink/85">{values.listSelector}</dd>
            <dt className="text-2xs uppercase tracking-terminal text-mute">élément</dt>
            <dd className="truncate text-ink/85">{values.itemSelector}</dd>
            <dt className="text-2xs uppercase tracking-terminal text-mute">profondeur</dt>
            <dd className="tabular-nums text-ink/85">{values.depth}</dd>
            <dt className="text-2xs uppercase tracking-terminal text-mute">concurrence</dt>
            <dd className="tabular-nums text-ink/85">{values.concurrency}</dd>
            <dt className="text-2xs uppercase tracking-terminal text-mute">proxies</dt>
            <dd className="text-ink/85">{values.useProxy ? 'activés' : 'désactivés'}</dd>
          </dl>
        ) : null}

        <Divider variant="dashed" />

        <footer className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-2xs uppercase tracking-terminal text-mute">
            {meta.label}
          </span>

          {onCancel ? (
            <Button variant="ghost" size="sm" onClick={onCancel} className="ml-auto">
              annuler
            </Button>
          ) : (
            <span className="ml-auto" />
          )}

          {current > 0 ? (
            <Button
              variant="secondary"
              size="sm"
              iconLeft={<Icon icon={ArrowLeft} size="xs" />}
              onClick={() => goTo(current - 1)}
              disabled={submitting}
            >
              précédent
            </Button>
          ) : null}

          <Button
            type="submit"
            size="sm"
            loading={submitting}
            iconRight={
              isLast ? <Icon icon={Check} size="xs" /> : <Icon icon={ArrowRight} size="xs" />
            }
          >
            {isLast ? 'créer la cible' : 'suivant'}
          </Button>
        </footer>
      </form>
    </section>
  );
}
