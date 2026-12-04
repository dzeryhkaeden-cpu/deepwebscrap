import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon } from '../Icon';

const inputVariants = cva(
  [
    'w-full min-w-0 bg-transparent font-mono text-ink',
    'outline-none placeholder:text-mute',
    'disabled:cursor-not-allowed disabled:text-mute',
  ],
  {
    variants: {
      size: {
        sm: 'h-8 text-xs',
        md: 'h-9 text-sm',
        lg: 'h-11 text-base',
      },
    },
    defaultVariants: {
      size: 'md',
    },
  },
);

export type InputSize = NonNullable<VariantProps<typeof inputVariants>['size']>;

export interface InputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {
  /** Bordure et halo danger + `aria-invalid`. */
  error?: boolean;
  /** Affiche le préfixe `> ` du terminal. */
  prompt?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  /** Classes du conteneur (bordure, largeur). */
  containerClassName?: string;
}

/**
 * Champ texte terminal. Le `ref` est transmis à l'input natif, qui reste
 * l'unique source de focus et d'accessibilité.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    className,
    containerClassName,
    size,
    error = false,
    prompt = false,
    iconLeft,
    iconRight,
    type = 'text',
    disabled,
    id,
    ...props
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);
  const resolvedType = isPassword && revealed ? 'text' : type;
  // Permet à un parent (FormField) de marquer le champ invalide sans écraser
  // l'état local `error` déjà fourni par l'appelant.
  const invalid =
    error || props['aria-invalid'] === true || props['aria-invalid'] === 'true'
      ? true
      : undefined;

  return (
    <div
      data-error={error ? '' : undefined}
      data-disabled={disabled ? '' : undefined}
      className={cn(
        'group flex items-center gap-2 rounded border bg-surface px-2.5',
        'transition-[border-color,box-shadow,background-color] duration-fast ease-terminal',
        error
          ? 'border-danger/70 focus-within:border-danger focus-within:shadow-neon-danger'
          : 'border-line hover:border-line-strong focus-within:border-matrix/70 focus-within:shadow-neon-soft focus-within:bg-surface-2',
        disabled && 'cursor-not-allowed opacity-50 hover:border-line',
        containerClassName,
      )}
    >
      {prompt ? (
        <span aria-hidden="true" className="select-none text-matrix/70">
          &gt;
        </span>
      ) : null}

      {iconLeft ? (
        <span aria-hidden="true" className="flex shrink-0 items-center text-mute">
          {iconLeft}
        </span>
      ) : null}

      <input
        {...props}
        ref={ref}
        id={inputId}
        type={resolvedType}
        disabled={disabled}
        aria-invalid={invalid}
        className={cn(inputVariants({ size }), className)}
      />

      {iconRight ? (
        <span aria-hidden="true" className="flex shrink-0 items-center text-mute">
          {iconRight}
        </span>
      ) : null}

      {isPassword ? (
        <button
          type="button"
          onClick={() => setRevealed((value) => !value)}
          aria-label={revealed ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
          aria-pressed={revealed}
          aria-controls={inputId}
          disabled={disabled}
          className={cn(
            'flex shrink-0 items-center rounded-sm p-0.5 text-mute',
            'transition-colors duration-fast hover:text-matrix',
            'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
            'disabled:pointer-events-none',
          )}
        >
          <Icon icon={revealed ? EyeOff : Eye} size="sm" />
        </button>
      ) : null}
    </div>
  );
});

Input.displayName = 'Input';
