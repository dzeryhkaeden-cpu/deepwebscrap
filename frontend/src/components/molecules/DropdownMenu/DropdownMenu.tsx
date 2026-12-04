import { Fragment, type ReactNode } from 'react';
import * as RadixDropdown from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';
import { Kbd } from '@/components/atoms';

export interface DropdownMenuAction {
  type?: 'item';
  id: string;
  label: string;
  icon?: ReactNode;
  /** Raccourci affiché à droite de l'item (purement indicatif). */
  shortcut?: string[];
  danger?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface DropdownMenuSeparator {
  type: 'separator';
  id: string;
}

export type DropdownMenuEntry = DropdownMenuAction | DropdownMenuSeparator;

export interface DropdownMenuGroup {
  id: string;
  label?: string;
  entries: DropdownMenuEntry[];
}

export interface DropdownMenuProps {
  /** Élément déclencheur (un seul enfant : Button, bouton icône…). */
  trigger: ReactNode;
  groups: DropdownMenuGroup[];
  align?: 'start' | 'center' | 'end';
  sideOffset?: number;
  onSelect?: (id: string) => void;
  className?: string;
}

const itemClasses = cn(
  'flex cursor-pointer select-none items-center gap-2 rounded-sm px-2 py-1.5',
  'font-mono text-xs text-ink outline-none',
  'data-[highlighted]:bg-matrix/10 data-[highlighted]:text-matrix',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
);

const dangerItemClasses = cn(
  'text-danger',
  'data-[highlighted]:bg-danger/10 data-[highlighted]:text-danger',
);

/**
 * Menu d'actions basé sur Radix : navigation flèches/Home/End, typeahead,
 * focus trap et retour de focus gérés par la primitive.
 */
export function DropdownMenu({
  trigger,
  groups,
  align = 'end',
  sideOffset = 6,
  onSelect,
  className,
}: DropdownMenuProps) {
  return (
    <RadixDropdown.Root>
      <RadixDropdown.Trigger asChild>{trigger}</RadixDropdown.Trigger>

      <RadixDropdown.Portal>
        <RadixDropdown.Content
          align={align}
          sideOffset={sideOffset}
          className={cn(
            'z-50 min-w-[200px] rounded border border-line-strong bg-surface-2 p-1 shadow-panel',
            'font-mono text-xs text-ink outline-none',
            className,
          )}
        >
          {groups.map((group, groupIndex) => (
            <Fragment key={group.id}>
              {groupIndex > 0 ? (
                <RadixDropdown.Separator className="my-1 h-px bg-line" />
              ) : null}

              <RadixDropdown.Group>
                {group.label ? (
                  <RadixDropdown.Label className="px-2 py-1 font-mono text-2xs uppercase tracking-terminal text-mute">
                    {group.label}
                  </RadixDropdown.Label>
                ) : null}

                {group.entries.map((entry) =>
                  entry.type === 'separator' ? (
                    <RadixDropdown.Separator key={entry.id} className="my-1 h-px bg-line" />
                  ) : (
                    <RadixDropdown.Item
                      key={entry.id}
                      disabled={entry.disabled}
                      textValue={entry.label}
                      onSelect={() => {
                        entry.onSelect?.();
                        onSelect?.(entry.id);
                      }}
                      className={cn(itemClasses, entry.danger && dangerItemClasses)}
                    >
                      {entry.icon ? (
                        <span aria-hidden="true" className="flex shrink-0 items-center">
                          {entry.icon}
                        </span>
                      ) : null}
                      <span className="flex-1 truncate">{entry.label}</span>
                      {entry.shortcut ? <Kbd keys={entry.shortcut} size="sm" /> : null}
                    </RadixDropdown.Item>
                  ),
                )}
              </RadixDropdown.Group>
            </Fragment>
          ))}
        </RadixDropdown.Content>
      </RadixDropdown.Portal>
    </RadixDropdown.Root>
  );
}
