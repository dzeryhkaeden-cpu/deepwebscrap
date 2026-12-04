import { Fragment, type HTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type KbdSize = 'sm' | 'md';

const keyStyles = {
  sm: 'h-4 min-w-4 px-1 text-2xs',
  md: 'h-5 min-w-5 px-1.5 text-2xs',
} as const;

export interface KbdProps extends HTMLAttributes<HTMLSpanElement> {
  /** Combinaison de touches, rendue avec des `+` décoratifs. */
  keys?: string[];
  size?: KbdSize;
  children?: ReactNode;
}

/** Touche(s) clavier, dans le style d'un manuel terminal. */
export function Kbd({ keys, size = 'md', className, children, ...props }: KbdProps) {
  const list = (keys ?? []).filter((key) => key.trim().length > 0);

  return (
    <span
      {...props}
      className={cn('inline-flex items-center gap-1 align-middle leading-none', className)}
    >
      {list.length > 0 ? (
        list.map((key, index) => (
          <Fragment key={`${key}-${index}`}>
            {index > 0 ? (
              <span aria-hidden="true" className="text-mute">
                +
              </span>
            ) : null}
            <kbd
              className={cn(
                'inline-flex items-center justify-center rounded-sm border border-line-strong bg-surface-2',
                'font-mono text-ink/80 shadow-inset',
                keyStyles[size],
              )}
            >
              {key}
            </kbd>
          </Fragment>
        ))
      ) : (
        <kbd
          className={cn(
            'inline-flex items-center justify-center rounded-sm border border-line-strong bg-surface-2',
            'font-mono text-ink/80 shadow-inset',
            keyStyles[size],
          )}
        >
          {children}
        </kbd>
      )}
    </span>
  );
}
