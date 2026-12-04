import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LayoutDashboard, ListChecks, Radar, Users } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { Sidebar, type SidebarGroup } from './Sidebar';

const groups: SidebarGroup[] = [
  {
    id: 'monitoring',
    label: 'Supervision',
    items: [
      {
        id: 'dashboard',
        label: 'Tableau de bord',
        href: '/',
        icon: LayoutDashboard,
        shortcut: ['g', 'd'],
      },
      { id: 'jobs', label: 'Jobs', href: '/jobs', icon: ListChecks, badge: '3' },
    ],
  },
  {
    id: 'system',
    label: 'Système',
    items: [
      { id: 'targets', label: 'Cibles', href: '/targets', icon: Radar },
      { id: 'users', label: 'Utilisateurs', href: '/users', icon: Users, roles: ['admin'] },
    ],
  },
];

describe('Sidebar', () => {
  beforeEach(() => {
    useUiStore.setState({ sidebarCollapsed: false, paletteOpen: false });
  });

  it('filtre les entrées selon le rôle', () => {
    const { rerender } = render(<Sidebar groups={groups} role="analyste" activeHref="/" />);

    expect(screen.getByRole('link', { name: 'Cibles' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Utilisateurs' })).toBeNull();

    rerender(<Sidebar groups={groups} role="admin" activeHref="/" />);
    expect(screen.getByRole('link', { name: 'Utilisateurs' })).toBeInTheDocument();
  });

  it('marque l’entrée courante avec aria-current="page"', () => {
    render(<Sidebar groups={groups} role="admin" activeHref="/jobs" />);

    const active = screen.getByRole('link', { name: /^Jobs/ });
    expect(active).toHaveAttribute('aria-current', 'page');
    expect(active).toHaveAttribute('data-active');

    expect(screen.getByRole('link', { name: 'Cibles' })).not.toHaveAttribute('aria-current');
  });

  it('se replie et se déplie via le bouton dédié', async () => {
    const user = userEvent.setup();
    render(<Sidebar groups={groups} role="admin" activeHref="/" />);

    const toggle = screen.getByRole('button', { name: 'Replier la navigation' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await user.click(toggle);

    expect(screen.getByRole('button', { name: 'Déplier la navigation' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByLabelText('Barre latérale')).toHaveAttribute('data-collapsed');
    // Les libellés restent accessibles en mode replié (texte sr-only).
    expect(screen.getByRole('link', { name: 'Tableau de bord' })).toHaveClass('justify-center');
  });

  it('notifie la navigation avec le href et l’identifiant', async () => {
    const user = userEvent.setup();
    const onNavigate = vi.fn();
    render(
      <Sidebar groups={groups} role="admin" activeHref="/" onNavigate={onNavigate} />,
    );

    await user.click(screen.getByRole('link', { name: /^Jobs/ }));
    expect(onNavigate).toHaveBeenCalledWith('/jobs', 'jobs');
  });

  it('affiche les groupes, les raccourcis et les badges', () => {
    render(<Sidebar groups={groups} role="admin" activeHref="/" />);

    expect(screen.getByRole('navigation', { name: 'Navigation principale' })).toBeInTheDocument();
    expect(screen.getByText('Supervision')).toBeInTheDocument();
    expect(screen.getByText('Système')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tableau de bord' })).toHaveTextContent('g');
    expect(screen.getByRole('link', { name: /^Jobs/ })).toHaveTextContent('3');
  });

  it('respecte un repli contrôlé par les props', async () => {
    const user = userEvent.setup();
    const onCollapseChange = vi.fn();
    render(
      <Sidebar
        groups={groups}
        role="admin"
        activeHref="/"
        collapsed
        onCollapseChange={onCollapseChange}
      />,
    );

    expect(screen.getByRole('button', { name: 'Déplier la navigation' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Déplier la navigation' }));
    expect(onCollapseChange).toHaveBeenCalledWith(false);
    // Toujours replié : l'état vient de la prop.
    expect(screen.getByLabelText('Barre latérale')).toHaveAttribute('data-collapsed');
  });
});
