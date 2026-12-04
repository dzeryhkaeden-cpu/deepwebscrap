import {
  cloneElement,
  isValidElement,
  useId,
  type ReactElement,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/utils';
import { Label } from '@/components/atoms';

export interface FormFieldControlProps {
  id?: string;
  required?: boolean;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
}

export interface FormFieldProps {
  /** Libellé associé au contrôle via `htmlFor` / `id`. */
  label: ReactNode;
  /** Input, Checkbox, Toggle ou tout contrôle acceptant id/aria-*. */
  children: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  disabled?: boolean;
  /** Force l'id du contrôle (sinon généré, ou repris de l'enfant). */
  id?: string;
  className?: string;
}

/**
 * Enveloppe de champ : associe le libellé, l'aide et l'erreur au contrôle.
 * Les attributs `id`, `aria-describedby`, `aria-invalid` et `required` sont
 * injectés dans l'enfant unique, ce qui le rend directement compatible avec
 * un `Controller` de react-hook-form (`field` fournit value/onChange, le
 * FormField fournit l'accessibilité).
 */
export function FormField({
  label,
  children,
  description,
  error,
  required = false,
  disabled = false,
  id,
  className,
}: FormFieldProps) {
  const generatedId = useId();
  const childId = isValidElement(children)
    ? (children.props as FormFieldControlProps).id
    : undefined;
  const controlId = id ?? childId ?? `field-${generatedId}`;
  const descriptionId = `${controlId}-description`;
  const errorId = `${controlId}-error`;
  const hasError = Boolean(error);

  const describedBy =
    [description ? descriptionId : null, hasError ? errorId : null]
      .filter((value): value is string => value !== null)
      .join(' ') || undefined;

  const control = isValidElement(children)
    ? cloneElement(children as ReactElement<FormFieldControlProps>, {
        id: controlId,
        'aria-describedby': describedBy,
        'aria-invalid': hasError || undefined,
        required: required || undefined,
      })
    : children;

  return (
    <div
      className={cn('flex w-full flex-col gap-1.5', disabled && 'opacity-60', className)}
      data-invalid={hasError ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
    >
      <Label htmlFor={controlId} required={required} muted={disabled}>
        {label}
      </Label>

      {control}

      {description ? (
        <p id={descriptionId} className="text-2xs leading-relaxed text-mute">
          {description}
        </p>
      ) : null}

      {hasError ? (
        <p id={errorId} role="alert" className="text-2xs leading-relaxed text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
