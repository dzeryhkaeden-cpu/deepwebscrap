import { useId, type ReactNode } from 'react';
import { LogOut, Settings, User } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import { Icon, Kbd, StatusDot, type StatusDotStatus } from '@/components/atoms';
import {
  DropdownMenu,
  SearchBar,
  type DropdownMenuGroup,
} from '@/components/molecules';
import { useTypewriter } from '@/hooks';
import { useUiStore } from '@/store/uiStore';
import { Cursor } from '@/components/atoms';
import type { UserRole } from '../Sidebar';

const WS_LABELS: Record<StatusDotStatus, string> = {
  online: 'WebSocket connecté',
  offline: 'WebSocket hors ligne',
  busy: 'WebSocket reconnexion',
  warning: 'WebSocket instable',
  error: 'WebSocket en erreur',
};

const headerVariants = cva(
  'sticky top-0 z-30 flex w-full flex-col gap-2 border-b border-line bg-bg/95 px-4 py-2 backdrop-blur-sm',
);

export interface TopbarUser {
  name: string;
  role: UserRole | string;
}

export interface TopbarProps {
  title: string;
  subtitle?: string;
  wsStatus?: StatusDotStatus;
  wsLabel?: string;
  user: TopbarUser;
  onSearch?: (value: string) => void;
  searchDebounceMs?: number;
  onOpenPalette?: () => void;
  paletteShortcut?: readonly string[];
  onUserAction?: (id: 'profile' | 'preferences' | 'logout') => void;
  /** Coupe l'effet machine à écrire du titre. */
  animateTitle?: boolean;
  actions?: ReactNode;
  className?: string;
}

/**
 * En-tête applicatif : titre tapé au clavier, recherche globale, accès à la
 * palette de commandes, état du WebSocket et menu utilisateur.
 */
export function Topbar({
  title,
  subtitle,
  wsStatus = 'online',
  wsLabel,
  user,
  onSearch,
  searchDebounceMs = 300,
  onOpenPalette,
  paletteShortcut = ['Ctrl', 'K'],
  onUserAction,
  animateTitle = true,
  actions,
  className,
}: TopbarProps) {
  const openPalette = useUiStore((state) => state.setPaletteOpen);
  const titleId = useId();
  const { text: typed, done } = useTypewriter(title, { enabled: animateTitle, speed: 24 });

  const handlePalette = (): void => {
    if (onOpenPalette) onOpenPalette();
    else openPalette(true);
  };

  const groups: DropdownMenuGroup[] = [
    {
      id: 'account',
      label: user.role,
      entries: [
        {
          id: 'profile',
          label: 'Profil',
          icon: <Icon icon={User} size="sm" />,
          onSelect: () => onUserAction?.('profile'),
        },
        {
          id: 'preferences',
          label: 'Préférences',
          icon: <Icon icon={Settings} size="sm" />,
          shortcut: ['Ctrl', ','],
          onSelect: () => onUserAction?.('preferences'),
        },
        { type: 'separator', id: 'sep-session' },
        {
          id: 'logout',
          label: 'Déconnexion',
          icon: <Icon icon={LogOut} size="sm" />,
          danger: true,
          onSelect: () => onUserAction?.('logout'),
        },
      ],
    },
  ];

  return (
    <header className={cn(headerVariants(), className)}>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h1
            id={titleId}
            aria-label={title}
            className="flex items-center gap-1 truncate font-mono text-lg uppercase tracking-terminal text-matrix"
          >
            <span aria-hidden="true" className="truncate">
              {typed}
            </span>
            <span aria-hidden="true" className={cn(!done && 'inline-flex')}>
              <Cursor />
            </span>
          </h1>
          {subtitle ? (
            <p className="truncate font-mono text-2xs text-mute">{subtitle}</p>
          ) : null}
        </div>

        <div className="order-3 w-full min-w-48 sm:order-2 sm:w-72">
          <SearchBar
            onSearch={onSearch}
            debounceMs={searchDebounceMs}
            placeholder="Rechercher une cible, un job…"
            aria-label="Recherche globale"
            shortcut="?"
          />
        </div>

        <div className="order-2 flex shrink-0 items-center gap-2 sm:order-3">
          {actions}

          <button
            type="button"
            onClick={handlePalette}
            className={cn(
              'flex h-8 items-center gap-2 rounded border border-line bg-surface px-2',
              'font-mono text-2xs uppercase tracking-terminal text-mute',
              'transition-colors duration-fast hover:border-matrix/60 hover:text-matrix',
              'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
            )}
            aria-label="Ouvrir la palette de commandes"
            aria-keyshortcuts="Control+K"
          >
            <span aria-hidden="true">cmd</span>
            <Kbd keys={[...paletteShortcut]} size="sm" className="hidden sm:inline-flex" />
          </button>

          <span
            className="hidden items-center gap-1.5 rounded border border-line bg-surface px-2 py-1 md:inline-flex"
            title={wsLabel ?? WS_LABELS[wsStatus]}
          >
            <StatusDot
              status={wsStatus}
              label={wsLabel ?? WS_LABELS[wsStatus]}
              size="sm"
              pulse={wsStatus === 'online'}
            />
            <span className="font-mono text-2xs uppercase tracking-terminal text-ink/70">
              {wsLabel ?? WS_LABELS[wsStatus]}
            </span>
          </span>

          <DropdownMenu
            trigger={
              <button
                type="button"
                className={cn(
                  'flex h-8 items-center gap-2 rounded border border-line bg-surface px-2',
                  'font-mono text-2xs text-ink/80 transition-colors duration-fast',
                  'hover:border-matrix/60 hover:text-matrix',
                  'outline-none focus-visible:shadow-[var(--dws-focus-ring)]',
                )}
                aria-label={`Menu utilisateur de ${user.name}`}
              >
                <span
                  aria-hidden="true"
                  className="grid size-4 place-items-center border border-matrix/60 bg-matrix/10 text-matrix"
                >
                  <Icon icon={User} size="xs" color="matrix" />
                </span>
                <span className="hidden max-w-28 truncate normal-case sm:inline">{user.name}</span>
              </button>
            }
            groups={groups}
          />
        </div>
      </div>
    </header>
  );
}
