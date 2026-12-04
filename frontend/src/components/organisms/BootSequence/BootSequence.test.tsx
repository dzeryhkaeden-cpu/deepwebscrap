import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BootSequence, type BootLine } from './BootSequence';

const lines: BootLine[] = [
  { id: 'kernel', text: 'chargement du noyau', meta: '12 ms' },
  { id: 'tor', text: 'bootstrap tor', status: 'ok' },
  { id: 'proxies', text: 'proxies indisponibles', status: 'error' },
];

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  delete document.documentElement.dataset.reducedMotion;
});

describe('BootSequence', () => {
  it('révèle les lignes progressivement puis signale la fin', () => {
    const onComplete = vi.fn();
    render(<BootSequence lines={lines} lineDelay={100} onComplete={onComplete} />);

    expect(screen.queryByText('chargement du noyau')).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByText('chargement du noyau')).toBeInTheDocument();
    expect(screen.queryByText('bootstrap tor')).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(screen.getByText('bootstrap tor')).toBeInTheDocument();
    expect(screen.getByText('proxies indisponibles')).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByText('prêt')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'passer' })).toBeNull();
  });

  it('met à jour la progression à chaque ligne', () => {
    render(<BootSequence lines={lines} lineDelay={50} />);

    const bar = screen.getByRole('progressbar', { name: 'démarrage' });
    expect(bar).toHaveAttribute('aria-valuenow', '0');

    act(() => {
      vi.advanceTimersByTime(50);
    });
    expect(bar).toHaveAttribute('aria-valuenow', '1');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(bar).toHaveAttribute('aria-valuenow', '3');
    expect(screen.getByText('3/3 modules')).toBeInTheDocument();
  });

  it('permet de passer la séquence', () => {
    const onComplete = vi.fn();
    const onSkip = vi.fn();
    render(
      <BootSequence lines={lines} lineDelay={10_000} onComplete={onComplete} onSkip={onSkip} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'passer' }));

    expect(onSkip).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByText('proxies indisponibles')).toBeInTheDocument();
    expect(screen.getByText('3/3 modules')).toBeInTheDocument();
  });

  it('respecte autoStart=false', () => {
    const onComplete = vi.fn();
    render(<BootSequence lines={lines} autoStart={false} onComplete={onComplete} />);

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(screen.queryByText('chargement du noyau')).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('affiche tout immédiatement si les animations sont réduites', () => {
    document.documentElement.dataset.reducedMotion = 'true';
    const onComplete = vi.fn();
    render(<BootSequence lines={lines} onComplete={onComplete} />);

    expect(screen.getByText('chargement du noyau')).toBeInTheDocument();
    expect(screen.getByText('proxies indisponibles')).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('affiche les statuts et les métadonnées', () => {
    render(<BootSequence lines={lines} autoStart={false} />);
    fireEvent.click(screen.getByRole('button', { name: 'passer' }));

    expect(screen.getByText('12 ms')).toBeInTheDocument();
    expect(screen.getByText('ok')).toBeInTheDocument();
    expect(screen.getByText('err')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /deepwebscraper/ })).toHaveAttribute(
      'data-state',
      'done',
    );
  });
});
