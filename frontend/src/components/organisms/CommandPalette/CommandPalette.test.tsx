import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { LayoutDashboard, Plus } from 'lucide-react';
import { useUiStore } from '@/store/uiStore';
import { CommandPalette, type CommandPaletteGroup } from './CommandPalette';

const originalScrollIntoView = Element.prototype.scrollIntoView;

const groups: CommandPaletteGroup[] = [
  {
    id: 'navigation',
    label: 'Navigation',
    actions: [
      {
        id: 'nav.dashboard',
        label: 'Tableau de bord',
        icon: LayoutDashboard,
        keywords: ['accueil'],
        shortcut: ['g', 'd'],
      },
      { id: 'nav.jobs', label: 'Jobs de scraping' },
    ],
  },
  {
    id: 'actions',
    label: 'Actions',
    actions: [
      { id: 'action.new', label: 'Nouvelle cible', icon: Plus },
      { id: 'action.purge', label: 'Purger les journaux', disabled: true },
    ],
  },
];

beforeAll(() => {
  Element.prototype.scrollIntoView = () => {};
});

afterAll(() => {
  Element.prototype.scrollIntoView = originalScrollIntoView;
});

beforeEach(() => {
  useUiStore.setState({ sidebarCollapsed: false, paletteOpen: false });
});

describe('CommandPalette', () => {
  it('affiche les groupes et les commandes quand elle est ouverte', () => {
    render(<CommandPalette groups={groups} open onOpenChange={() => {}} />);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Navigation')).toBeInTheDocument();
    expect(screen.getByText('Actions')).toBeInTheDocument();
    expect(screen.getByText('Tableau de bord')).toBeInTheDocument();
    expect(screen.getByText('Jobs de scraping')).toBeInTheDocument();
  });

  it('ne rend rien quand elle est fermée', () => {
    render(<CommandPalette groups={groups} open={false} onOpenChange={() => {}} />);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('filtre les commandes à la saisie et affiche l’état vide', async () => {
    const user = userEvent.setup();
    render(<CommandPalette groups={groups} open onOpenChange={() => {}} />);

    const input = screen.getByPlaceholderText('tapez une commande…');
    await user.type(input, 'accueil');

    expect(screen.getByText('Tableau de bord')).toBeInTheDocument();
    expect(screen.queryByText('Jobs de scraping')).toBeNull();

    await user.clear(input);
    await user.type(input, 'zzzzz');
    expect(screen.getByText('aucune commande trouvée')).toBeInTheDocument();
  });

  it('exécute la commande choisie et referme la palette', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const action = vi.fn();
    const onOpenChange = vi.fn();
    const withHandler: CommandPaletteGroup[] = [
      {
        id: 'navigation',
        label: 'Navigation',
        actions: [{ id: 'nav.jobs', label: 'Jobs de scraping', onSelect: action }],
      },
    ];

    render(
      <CommandPalette
        groups={withHandler}
        open
        onSelect={onSelect}
        onOpenChange={onOpenChange}
      />,
    );

    await user.click(screen.getByText('Jobs de scraping'));

    expect(action).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('nav.jobs');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it('ignore une commande désactivée', () => {
    const onSelect = vi.fn();
    render(<CommandPalette groups={groups} open onSelect={onSelect} onOpenChange={() => {}} />);

    fireEvent.click(screen.getByText('Purger les journaux'));
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('s’ouvre avec le raccourci Ctrl+K via uiStore', () => {
    render(<CommandPalette groups={groups} />);

    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    expect(useUiStore.getState().paletteOpen).toBe(true);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('respecte l’état ouvert contrôlé et notifie la fermeture', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    render(<CommandPalette groups={groups} open onOpenChange={onOpenChange} />);

    await user.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(useUiStore.getState().paletteOpen).toBe(false);
  });
});
