import { useId, useMemo, useState } from 'react';
import { AlertTriangle, CalendarClock } from 'lucide-react';
import { cn } from '@/lib/utils';
import { describeCron, isValidCronExpression, nextCronRuns } from '@/lib/cron';
import { Button, Icon, Input } from '@/components/atoms';

export const CRON_FIELD_LABELS = [
  { short: 'MIN', long: 'Minute', placeholder: '0-59' },
  { short: 'HEU', long: 'Heure', placeholder: '0-23' },
  { short: 'JDM', long: 'Jour du mois', placeholder: '1-31' },
  { short: 'MOI', long: 'Mois', placeholder: '1-12' },
  { short: 'JDS', long: 'Jour de la semaine', placeholder: '0-6' },
] as const;

export const CRON_PRESETS = [
  { id: 'hourly', label: 'Chaque heure', expression: '0 * * * *' },
  { id: 'daily', label: 'Chaque jour à 03:00', expression: '0 3 * * *' },
  { id: 'six-hours', label: 'Toutes les 6 h', expression: '0 */6 * * *' },
  { id: 'monday', label: 'Lundi 08:00', expression: '0 8 * * 1' },
] as const;

const DEFAULT_EXPRESSION = '0 * * * *';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function toParts(expression: string): string[] {
  const parts = expression.trim().split(/\s+/);
  return Array.from({ length: 5 }, (_, index) => parts[index] ?? '*');
}

export interface CronInputProps {
  /** Expression contrôlée. */
  value?: string;
  defaultValue?: string;
  onChange?: (expression: string, isValid: boolean) => void;
  disabled?: boolean;
  className?: string;
  id?: string;
}

/**
 * Éditeur cron 5 champs : validation immédiate, traduction française et
 * aperçu des 3 prochaines exécutions. Aucun appel réseau.
 */
export function CronInput({
  value,
  defaultValue = DEFAULT_EXPRESSION,
  onChange,
  disabled = false,
  className,
  id,
}: CronInputProps) {
  const generatedId = useId();
  const baseId = id ?? `cron-${generatedId}`;
  const [innerParts, setInnerParts] = useState<string[]>(() => toParts(defaultValue));

  const isControlled = value !== undefined;
  const parts = isControlled ? toParts(value) : innerParts;
  const expression = parts.join(' ');

  const valid = isValidCronExpression(expression);
  const description = useMemo(() => describeCron(expression), [expression]);
  const runs = useMemo(
    () => (valid ? nextCronRuns(expression, 3) : []),
    [expression, valid],
  );

  const commit = (nextParts: string[]): void => {
    if (!isControlled) setInnerParts(nextParts);
    const nextExpression = nextParts.join(' ');
    onChange?.(nextExpression, isValidCronExpression(nextExpression));
  };

  const updateField = (index: number, next: string): void => {
    const nextParts = [...parts];
    nextParts[index] = next.trim();
    commit(nextParts);
  };

  const applyPreset = (presetExpression: string): void => {
    const nextParts = toParts(presetExpression);
    if (!isControlled) setInnerParts(nextParts);
    onChange?.(presetExpression, isValidCronExpression(presetExpression));
  };

  return (
    <div className={cn('flex w-full flex-col gap-3', disabled && 'opacity-60', className)}>
      <div className="flex flex-wrap gap-2">
        {CRON_FIELD_LABELS.map((field, index) => (
          <div key={field.short} className="flex w-[86px] flex-col gap-1">
            <span className="font-mono text-2xs uppercase tracking-terminal text-mute">
              {field.short}
            </span>
            <Input
              id={`${baseId}-${index}`}
              size="sm"
              value={parts[index] ?? ''}
              onChange={(event) => updateField(index, event.target.value)}
              placeholder={field.placeholder}
              aria-label={field.long}
              aria-invalid={!valid || undefined}
              disabled={disabled}
              className="text-center"
              spellCheck={false}
              autoComplete="off"
            />
          </div>
        ))}
      </div>

      <p className="font-mono text-2xs text-mute">
        <span className="text-ink/60">expression</span>{' '}
        <code data-testid="cron-expression" className="text-cyan">
          {expression}
        </code>
      </p>

      {valid ? (
        <p className="flex items-center gap-1.5 font-mono text-xs text-matrix" data-testid="cron-description">
          <Icon icon={CalendarClock} size="sm" color="matrix" />
          {description}
        </p>
      ) : (
        <p role="alert" className="flex items-center gap-1.5 font-mono text-xs text-danger">
          <Icon icon={AlertTriangle} size="sm" color="danger" />
          Expression cron invalide. Vérifiez les bornes de chaque champ.
        </p>
      )}

      {valid && runs.length > 0 ? (
        <div className="flex flex-col gap-1">
          <span className="font-mono text-2xs uppercase tracking-terminal text-mute">
            Prochaines exécutions
          </span>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-2xs text-ink/70">
            {runs.map((run) => (
              <li key={run.toISOString()} className="flex items-center gap-1">
                <span aria-hidden="true" className="text-matrix">
                  &gt;
                </span>
                <time dateTime={run.toISOString()}>{dateFormatter.format(run)}</time>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-2xs uppercase tracking-terminal text-mute">presets</span>
        {CRON_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => applyPreset(preset.expression)}
            className="normal-case tracking-normal"
          >
            {preset.label}
          </Button>
        ))}
      </div>
    </div>
  );
}
