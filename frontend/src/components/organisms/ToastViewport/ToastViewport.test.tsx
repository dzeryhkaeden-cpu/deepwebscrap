import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetToastCounter, useToastStore } from '@/store/toastStore';
import { ToastViewport } from './ToastViewport';

const provided = [
  { id: 'a', variant: 'success' as const, title: 'job terminé', duration: 0 },
  { id: 'b', variant: 'error' as const, title: 'connexion perdue', duration: 0 },
];

beforeEach(() => {
  resetToastCounter();
  useToastStore.setState({ toasts: [], maxVisible: 4 });
});

describe('toastStore', () => {
  it('empile une notification avec des valeurs par défaut', () => {
    const id = useToastStore.getState().pushToast({ title: 'premier' });

    expect(id).toBe('toast-1');
    expect(useToastStore.getState().toasts).toEqual([
      expect.objectContaining({
        id: 'toast-1',
        title: 'premier',
        variant: 'info',
        duration: 5000,
      }),
    ]);
  });

  it('conserve les identifiants explicites et remplace les doublons', () => {
    const { pushToast } = useToastStore.getState();
    pushToast({ id: 'fixe', title: 'un' });
    pushToast({ id: 'fixe', title: 'deux' });

    const { toasts } = useToastStore.getState();
    expect(toasts).toHaveLength(1);
    expect(toasts[0]?.title).toBe('deux');
  });

  it('limite la file aux plus récentes et gère suppression/effacement', () => {
    const { pushToast, setMaxVisible, dismissToast, clearToasts } = useToastStore.getState();
    setMaxVisible(2);
    pushToast({ title: 'un' });
    pushToast({ title: 'deux' });
    pushToast({ title: 'trois' });

    expect(useToastStore.getState().toasts.map((toast) => toast.title)).toEqual([
      'deux',
      'trois',
    ]);

    dismissToast('toast-3');
    expect(useToastStore.getState().toasts.map((toast) => toast.title)).toEqual(['deux']);

    clearToasts();
    expect(useToastStore.getState().toasts).toHaveLength(0);
  });
});

describe('ToastViewport', () => {
  it('affiche les notifications fournies par props', () => {
    render(<ToastViewport toasts={provided} />);

    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region.className).toContain('bottom-3');
    expect(within(region).getByText('job terminé')).toBeInTheDocument();
    expect(within(region).getByText('connexion perdue')).toBeInTheDocument();
    expect(within(region).getAllByRole('listitem')).toHaveLength(2);
  });

  it('ne rend rien sans notification', () => {
    render(<ToastViewport toasts={[]} />);
    expect(screen.queryByRole('region', { name: 'Notifications' })).toBeNull();
  });

  it('limite aux notifications les plus récentes et positionne le calque', () => {
    render(<ToastViewport toasts={provided} limit={1} position="top-left" />);

    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(region.className).toContain('top-3');
    expect(region.className).toContain('left-3');
    expect(within(region).queryByText('job terminé')).toBeNull();
    expect(within(region).getByText('connexion perdue')).toBeInTheDocument();
  });

  it('remonte la fermeture d’une notification', async () => {
    const user = userEvent.setup();
    const onDismiss = vi.fn();
    render(<ToastViewport toasts={provided} onDismiss={onDismiss} />);

    const [first] = screen.getAllByRole('listitem');
    await user.click(within(first!).getByRole('button', { name: 'Fermer la notification' }));

    await waitFor(() => expect(onDismiss).toHaveBeenCalledWith('a'));
  });

  it('fonctionne branché sur le toastStore', async () => {
    const user = userEvent.setup();
    useToastStore.getState().pushToast({ title: 'depuis le store', duration: 0 });

    render(<ToastViewport />);

    const region = screen.getByRole('region', { name: 'Notifications' });
    expect(within(region).getByText('depuis le store')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: 'Fermer la notification' }));
    await waitFor(() => expect(useToastStore.getState().toasts).toHaveLength(0));
  });
});
