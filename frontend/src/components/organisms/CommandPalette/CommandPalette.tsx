import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Command } from 'cmdk';
import { CornerDownLeft, Search, Terminal, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Icon, Kbd } from '@/components/atoms';
import { useHotkeys } from '@/hooks';
import { useUiStore } from '@/store/uiStore';

export interface CommandAction {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Texte secondaire (route, description courte). */
  hint?: string;
  /** Mots supplémentaires pour la recherche. */
  keywords?: string[];
  shortcut?: string[];
  disabled?: boolean;
  onSelect?: () => void;
}

export interface CommandPaletteGroup {
  id: string;
  label: string;
  actions: readonly CommandAction[];
}

export interface CommandPaletteProps {
  groups: readonly CommandPaletteGroup[];
  /** État contrôlé ; sinon synchronisé avec `uiStore.paletteOpen`. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (actionId: string) => void;
  placeholder?: string;
  emptyLabel?: ReactNode;
  /** Combinaisons d'ouverture globales. */
  hotkey?: string[];
  title?: string;
  className?: string;
}

/**
 * Palette de commandes (Ctrl+K) basée sur cmdk : recherche floue,
 * navigation flèches/Entrée, groupes et raccourcis. L'état ouvert peut être
 * contrôlé par le parent ou, par défaut, par `uiStore`.
 */
export function CommandPalette({
  groups,
  open,
  onOpenChange,
  onSelect,
  placeholder = 'tapez une commande…',
  emptyLabel = 'aucune commande trouvée',
  hotkey = ['mod+k', 'ctrl+k'],
  title = 'palette de commandes',
  className,
}: CommandPaletteProps) {
  const titleId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const storeOpen = useUiStore((state) => state.paletteOpen);
  const isOpen = open ?? storeOpen;

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 0);
    return () => clearTimeout(timer);
  }, [isOpen]);

  const setOpen = (next: boolean): void => {
    if (open === undefined) useUiStore.getState().setPaletteOpen(next);
    onOpenChange?.(next);
  };

  useHotkeys([
    {
      keys: hotkey,
      allowInInputs: true,
      handler: () => setOpen(true),
    },
  ]);

  const handleSelect = (action: CommandAction): void => {
    if (action.disabled) return;
    action.onSelect?.();
    onSelect?.(action.id);
    setOpen(false);
  };

  return (
    <Command.Dialog
      open={isOpen}
      onOpenChange={setOpen}
      label={title}
      aria-labelledby={titleId}
      overlayClassName="fixed inset-0 z-[var(--dws-z-command)] bg-bg/75 backdrop-blur-[2px]"
      contentClassName={cn(
        'fixed left-1/2 top-[16vh] z-[var(--dws-z-command)] w-[min(640px,calc(100vw-2rem))] -translate-x-1/2',
        'overflow-hidden rounded border border-line-strong bg-surface shadow-panel outline-none',
        className,
      )}
    >
      <h2 id={titleId} className="sr-only">
        {title}
      </h2>

      <div className="flex items-center gap-2 border-b border-line px-3 py-2">
        <Icon icon={Search} size="sm" color="matrix" />
        <Command.Input
          ref={inputRef}
          placeholder={placeholder}
          className={cn(
            'h-7 w-full bg-transparent font-mono text-xs text-ink outline-none',
            'placeholder:text-mute',
          )}
        />
        <Kbd keys={['esc']} size="sm" />
      </div>

      <Command.List className="max-h-[min(420px,60vh)] overflow-y-auto p-1">
        <Command.Empty className="px-3 py-6 text-center font-mono text-xs text-mute">
          <Icon icon={Terminal} size="sm" className="mx-auto mb-1" />
          {emptyLabel}
        </Command.Empty>

        {groups.map((group) => (
          <Command.Group
            key={group.id}
            heading={group.label}
            className="mb-1 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1 [&_[cmdk-group-heading]]:font-mono [&_[cmdk-group-heading]]:text-2xs [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-terminal [&_[cmdk-group-heading]]:text-mute"
          >
            {group.actions.map((action) => (
              <Command.Item
                key={action.id}
                value={action.id}
                keywords={[action.label, ...(action.keywords ?? [])]}
                disabled={action.disabled}
                onSelect={() => handleSelect(action)}
                className={cn(
                  'flex cursor-pointer items-center gap-2 rounded-sm px-2 py-1.5',
                  'font-mono text-xs text-ink outline-none',
                  'data-[selected=true]:bg-matrix/10 data-[selected=true]:text-matrix',
                  'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-40',
                )}
              >
                {action.icon ? <Icon icon={action.icon} size="sm" /> : null}
                <span className="truncate">{action.label}</span>
                {action.hint ? (
                  <span className="ml-auto truncate font-mono text-2xs text-mute">
                    {action.hint}
                  </span>
                ) : null}
                {action.shortcut ? (
                  <Kbd keys={action.shortcut} size="sm" className="ml-auto shrink-0" />
                ) : null}
              </Command.Item>
            ))}
          </Command.Group>
        ))}
      </Command.List>

      <footer className="flex items-center gap-3 border-t border-line px-3 py-1.5 font-mono text-2xs text-mute">
        <span className="flex items-center gap-1">
          <Kbd keys={['↑', '↓']} size="sm" /> naviguer
        </span>
        <span className="flex items-center gap-1">
          <Kbd keys={['↵']} size="sm" />
          <Icon icon={CornerDownLeft} size="xs" /> exécuter
        </span>
        <span className="ml-auto uppercase tracking-terminal">deepwebscraper</span>
      </footer>
    </Command.Dialog>
  );
}
