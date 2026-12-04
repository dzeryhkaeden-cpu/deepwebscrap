import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useUiStore } from '@/store/uiStore';
import { Topbar } from './Topbar';

const user = { name: 'operator', role: 'admin' } as const;

describe('Topbar', () => {
  beforeEach(() => {
    useUiStore.setState({ sidebarCollapsed: false, paletteOpen: false });
  });

  it('expose le titre complet en nom accessible même pendant l’animation', () => {
    render(<Topbar title="Tableau de bord" user={user} />);

    expect(screen.getByRole('heading', { name: 'Tableau de bord', level: 1 })).toBeInTheDocument();
    expect(screen.getByRole('banner')).toBeInTheDocument();
  });

  it('transmet la recherche après le debounce configuré', async () => {
    const onSearch = vi.fn();
    render(<Topbar title="Jobs" user={user} onSearch={onSearch} searchDebounceMs={0} />);

    await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Recherche globale' }), 'nv-01');
    expect(onSearch).toHaveBeenLastCalledWith('nv-01');
  });

  it('ouvre la palette via le bouton et le raccourci annoncé', async () => {
    const userEventInstance = userEvent.setup();
    const onOpenPalette = vi.fn();
    render(<Topbar title="Jobs" user={user} onOpenPalette={onOpenPalette} />);

    const button = screen.getByRole('button', { name: 'Ouvrir la palette de commandes' });
    expect(button).toHaveAttribute('aria-keyshortcuts', 'Control+K');

    await userEventInstance.click(button);
    expect(onOpenPalette).toHaveBeenCalledTimes(1);
  });

  it('ouvre la palette du store quand aucun callback n’est fourni', async () => {
    render(<Topbar title="Jobs" user={user} />);
    await userEvent.setup().click(
      screen.getByRole('button', { name: 'Ouvrir la palette de commandes' }),
    );
    expect(useUiStore.getState().paletteOpen).toBe(true);
  });

  it('affiche l’état de la connexion WebSocket', () => {
    const { rerender } = render(<Topbar title="Jobs" user={user} wsStatus="online" />);
    expect(screen.getByText('WebSocket connecté')).toBeInTheDocument();

    rerender(
      <Topbar title="Jobs" user={user} wsStatus="offline" wsLabel="hors ligne · reconnexion 3/5" />,
    );
    expect(screen.getByText('hors ligne · reconnexion 3/5')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'hors ligne · reconnexion 3/5' })).toBeInTheDocument();
  });

  it('remonte les actions du menu utilisateur', async () => {
    const userEventInstance = userEvent.setup();
    const onUserAction = vi.fn();
    render(<Topbar title="Jobs" user={user} onUserAction={onUserAction} />);

    await userEventInstance.click(
      screen.getByRole('button', { name: 'Menu utilisateur de operator' }),
    );
    await userEventInstance.click(screen.getByRole('menuitem', { name: /Déconnexion/ }));

    expect(onUserAction).toHaveBeenCalledWith('logout');
  });
});
