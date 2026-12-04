import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOAST_EXIT_MS, ToastItem } from './ToastItem';

describe('ToastItem', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('utilise role status, et role alert pour une erreur', () => {
    const { rerender } = render(<ToastItem title="Job démarré" />);
    expect(screen.getByRole('status')).toHaveTextContent('Job démarré');

    rerender(<ToastItem variant="error" title="Job échoué" />);
    expect(screen.getByRole('alert')).toHaveAttribute('aria-live', 'assertive');
  });

  it('ferme via le bouton après l’animation de sortie', () => {
    const onClose = vi.fn();
    render(<ToastItem title="Info" onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Fermer la notification' }));
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'closed');

    act(() => {
      vi.advanceTimersByTime(TOAST_EXIT_MS - 1);
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('s’auto-ferme après la durée configurée', () => {
    const onClose = vi.fn();
    render(<ToastItem title="Auto" duration={1000} onClose={onClose} />);

    act(() => {
      vi.advanceTimersByTime(999);
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1 + TOAST_EXIT_MS);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('met le timer en pause au survol et reprend au départ', () => {
    const onClose = vi.fn();
    render(<ToastItem title="Pause" duration={5000} onClose={onClose} />);

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    // React déclenche onMouseEnter via mouseover (événement qui bulle).
    fireEvent.mouseOver(screen.getByRole('status'));
    expect(screen.getByTestId('toast-progress')).toHaveStyle({ animationPlayState: 'paused' });

    act(() => {
      vi.advanceTimersByTime(20000);
    });
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.mouseOut(screen.getByRole('status'));
    act(() => {
      vi.advanceTimersByTime(2999);
    });
    expect(onClose).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1 + TOAST_EXIT_MS);
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('désactive l’auto-dismiss avec duration=0', () => {
    const onClose = vi.fn();
    render(<ToastItem title="Persistant" duration={0} onClose={onClose} />);

    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByTestId('toast-progress')).toBeNull();
  });
});
