import { useMemo, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { cva } from 'class-variance-authority';
import { cn, focusRing } from '@/lib/utils';
import { Badge, Divider, Icon, Kbd } from '@/components/atoms';
import { useUiStore } from '@/store/uiStore';

export const USER_ROLES = ['admin', 'analyste', 'lecteur'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export interface SidebarItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
  /** Rôles autorisés ; absent = visible par tous. */
  roles?: readonly UserRole[];
  /** Raccourci affiché (purement indicatif). */
  shortcut?: readonly string[];
  badge?: string;
}

export interface SidebarGroup {
  id: string;
  label?: string;
  items: readonly SidebarItem[];
}

const asideVariants = cva(
  'relative flex h-full shrink-0 flex-col border-r border-line bg-surface/80 backdrop-blur-sm',
  {
    variants: {
      collapsed: {
        true: 'w-14',
        false: 'w-60',
      },
    },
    defaultVariants: { collapsed: false },
  },
);

const itemVariants = cva(
  [
    'group/item relative flex items-center gap-2 rounded-sm py-2 pr-2 pl-2.5',
    'font-mono text-xs text-ink/80',
    'transition-[color,background-color,box-shadow] duration-fast ease-terminal',
    'hover:bg-surface-2 hover:text-matrix',
    focusRing,
  ],
  {
    variants: {
      active: {
        true: 'bg-matrix/10 text-matrix shadow-neon-soft before:absolute before:inset-y-1 before:left-0 before:w-0.5 before:bg-matrix',
        false: '',
      },
      collapsed: {
        true: 'justify-center px-0',
        false: '',
      },
    },
    defaultVariants: { active: false, collapsed: false },
  },
);

export interface SidebarProps {
  groups: readonly SidebarGroup[];
  /** Rôle courant : filtre les entrées non autorisées. */
  role: UserRole;
  /** `href` de la page courante (`aria-current="page"`). */
  activeHref?: string;
  /** Force l'état replié (sinon `uiStore`). */
  collapsed?: boolean;
  onCollapseChange?: (collapsed: boolean) => void;
  onNavigate?: (href: string, id: string) => void;
  footer?: ReactNode;
  className?: string;
}

function visibleGroups(
  groups: readonly SidebarGroup[],
  role: UserRole,
): Array<{ id: string; label?: string; items: SidebarItem[] }> {
  return groups
    .map((group) => ({
      id: group.id,
      ...(group.label !== undefined ? { label: group.label } : {}),
      items: group.items.filter((item) => !item.roles || item.roles.includes(role)),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * Navigation principale : groupes, filtrage par rôle, état replié (icônes
 * seules + infobulle) et lueur néon sur l'entrée courante.
 */
export function Sidebar({
  groups,
  role,
  activeHref,
  collapsed,
  onCollapseChange,
  onNavigate,
  footer,
  className,
}: SidebarProps) {
  const storedCollapsed = useUiStore((state) => state.sidebarCollapsed);
  const toggleSidebar = useUiStore((state) => state.toggleSidebar);

  const isCollapsed = collapsed ?? storedCollapsed;
  const shown = useMemo(() => visibleGroups(groups, role), [groups, role]);

  const handleToggle = (): void => {
    const next = !isCollapsed;
    if (collapsed === undefined) toggleSidebar();
    onCollapseChange?.(next);
  };

  return (
    <aside
      aria-label="Barre latérale"
      data-collapsed={isCollapsed ? '' : undefined}
      className={cn(asideVariants({ collapsed: isCollapsed }), className)}
    >
      <div
        className={cn(
          'flex h-12 shrink-0 items-center gap-2 border-b border-line px-2.5',
          isCollapsed && 'justify-center px-0',
        )}
      >
        <span
          aria-hidden="true"
          className="grid size-5 shrink-0 place-items-center border border-matrix/70 bg-matrix/10 font-mono text-2xs uppercase text-matrix shadow-neon-soft"
        >
          dw
        </span>
        {isCollapsed ? null : (
          <span className="min-w-0 flex-1 truncate font-mono text-xs uppercase tracking-terminal text-matrix">
            deepwebscraper
          </span>
        )}
        <button
          type="button"
          onClick={handleToggle}
          aria-pressed={isCollapsed}
          aria-label={isCollapsed ? 'Déplier la navigation' : 'Replier la navigation'}
          className={cn(
            'flex size-6 shrink-0 items-center justify-center rounded-sm text-mute',
            'transition-colors duration-fast hover:text-matrix',
            focusRing,
          )}
        >
          <Icon icon={isCollapsed ? ChevronsRight : ChevronsLeft} size="sm" />
        </button>
      </div>

      <nav
        aria-label="Navigation principale"
        className="flex-1 overflow-y-auto overflow-x-visible py-2"
      >
        {shown.map((group) => {
          const headingId = `nav-group-${group.id}`;
          return (
            <div key={group.id} className="mb-2">
              {group.label && !isCollapsed ? (
                <p
                  id={headingId}
                  className="px-3 pb-1 pt-2 font-mono text-2xs uppercase tracking-terminal text-mute"
                >
                  {group.label}
                </p>
              ) : null}
              {group.label && isCollapsed ? (
                <Divider className="mx-2 mb-2" aria-hidden="true" />
              ) : null}

              <ul
                aria-labelledby={group.label && !isCollapsed ? headingId : undefined}
                className={cn('flex flex-col gap-0.5', isCollapsed ? 'px-1.5' : 'px-2')}
              >
                {group.items.map((item) => {
                  const active = activeHref !== undefined && item.href === activeHref;
                  return (
                    <li key={item.id}>
                      <a
                        href={item.href}
                        title={isCollapsed ? item.label : undefined}
                        aria-current={active ? 'page' : undefined}
                        data-active={active ? '' : undefined}
                        onClick={(event) => {
                          if (!onNavigate) return;
                          event.preventDefault();
                          onNavigate(item.href, item.id);
                        }}
                        className={cn(
                          itemVariants({ active, collapsed: isCollapsed }),
                          isCollapsed && 'h-9 py-0',
                        )}
                      >
                        <Icon
                          icon={item.icon}
                          size="sm"
                          color={active ? 'matrix' : 'mute'}
                          className={cn('transition-colors duration-fast', !active && 'group-hover/item:text-matrix')}
                        />
                        <span className={cn('min-w-0 flex-1 truncate', isCollapsed && 'sr-only')}>
                          {item.label}
                        </span>

                        {!isCollapsed && item.badge ? (
                          <Badge variant={active ? 'success' : 'neutral'} className="shrink-0">
                            {item.badge}
                          </Badge>
                        ) : null}
                        {isCollapsed && item.badge ? (
                          <span
                            aria-hidden="true"
                            className="absolute right-1.5 top-1.5 size-1 rounded-sm bg-matrix"
                          />
                        ) : null}
                        {!isCollapsed && item.shortcut ? (
                          <span aria-hidden="true" className="shrink-0">
                            <Kbd keys={[...item.shortcut]} size="sm" className="opacity-60" />
                          </span>
                        ) : null}

                        {isCollapsed ? (
                          <span
                            aria-hidden="true"
                            role="presentation"
                            className={cn(
                              'pointer-events-none absolute left-full z-20 ml-2 hidden whitespace-nowrap',
                              'rounded-sm border border-line-strong bg-surface-2 px-2 py-1',
                              'font-mono text-2xs text-ink shadow-panel',
                              'group-hover/item:block group-focus-visible/item:block',
                            )}
                          >
                            {item.label}
                          </span>
                        ) : null}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      <div className={cn('border-t border-line p-2', isCollapsed && 'flex justify-center px-0 py-2')}>
        {footer}
      </div>
    </aside>
  );
}
