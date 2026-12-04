import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LogStream, type LogEntry } from './LogStream';

/** jsdom ne calcule pas la mise en page : viewport simulé pour le virtualiseur. */
beforeEach(() => {
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(360);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(900);
});

const entries: LogEntry[] = [
  { id: 'l1', timestamp: '12:00:01', level: 'INFO', message: 'GET /market/page/1 → 200', source: 'crawler' },
  { id: 'l2', timestamp: '12:00:02', level: 'WARN', message: 'proxy lent : 842 ms', source: 'proxy-pool' },
  { id: 'l3', timestamp: '12:00:03', level: 'ERR', message: 'timeout après 30 s', source: 'worker-01' },
  { id: 'l4', timestamp: '12:00:04', level: 'INFO', message: 'extraction terminée', source: 'crawler' },
];

function scrollRegion(): HTMLElement {
  return screen.getByRole('log', { name: 'Flux de journaux' });
}

describe('LogStream', () => {
  it('filtre les lignes par niveau', async () => {
    const user = userEvent.setup();
    render(<LogStream entries={entries} />);

    expect(scrollRegion()).toHaveTextContent('GET /market/page/1');

    await user.click(screen.getByRole('button', { name: /ERR/ }));

    expect(scrollRegion()).not.toHaveTextContent('GET /market/page/1');
    expect(scrollRegion()).toHaveTextContent('timeout après 30 s');
    expect(screen.getByRole('button', { name: /ERR/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('recherche et surligne le terme', async () => {
    const user = userEvent.setup();
    const { container } = render(<LogStream entries={entries} />);

    await user.type(
      screen.getByRole('searchbox', { name: 'Rechercher dans les journaux' }),
      'timeout',
    );

    expect(scrollRegion()).toHaveTextContent('timeout après 30 s');
    expect(scrollRegion()).not.toHaveTextContent('extraction terminée');
    expect(container.querySelector('mark')).toHaveTextContent('timeout');
  });

  it('suspend l’autoscroll au défilement manuel puis le reprend', async () => {
    const user = userEvent.setup();
    render(<LogStream entries={entries} />);

    const region = scrollRegion();
    expect(screen.getByText('autoscroll')).toBeInTheDocument();

    Object.defineProperty(region, 'scrollHeight', { configurable: true, value: 500 });
    Object.defineProperty(region, 'clientHeight', { configurable: true, value: 100 });
    region.scrollTop = 0;
    fireEvent.scroll(region);

    expect(screen.getByText('autoscroll suspendu')).toBeInTheDocument();
    const resume = screen.getByRole('button', { name: /reprendre/ });
    expect(resume).toHaveAttribute('aria-pressed', 'true');

    await user.click(resume);
    expect(screen.getByText('autoscroll')).toBeInTheDocument();
  });

  it('plafonne le tampon aux dernières lignes reçues', () => {
    const many: LogEntry[] = Array.from({ length: 150 }, (_, index) => ({
      id: `cap-${index}`,
      timestamp: `12:00:${String(index % 60).padStart(2, '0')}`,
      level: index < 50 ? 'ERR' : 'INFO',
      message: `ligne ${index}`,
    }));

    render(<LogStream entries={many} maxLines={100} />);

    // Les 50 plus anciennes (ERR) sont écartées du tampon.
    expect(screen.getByRole('button', { name: /ERR/ })).toHaveTextContent('ERR0');
    expect(screen.getByRole('button', { name: /INFO/ })).toHaveTextContent('INFO100');
    expect(screen.getByText(/150 reçues/)).toBeInTheDocument();
  });

  it('copie la sélection formatée', async () => {
    const user = userEvent.setup();
    const onCopy = vi.fn();
    render(<LogStream entries={entries} onCopy={onCopy} />);

    await user.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne l3' }));
    const copy = screen.getByRole('button', { name: 'Copier la sélection (1)' });
    expect(copy).toBeEnabled();

    await user.click(copy);

    expect(onCopy).toHaveBeenCalledWith('12:00:03 [ERR] [worker-01] timeout après 30 s');
  });

  it('affiche un état vide', () => {
    render(<LogStream entries={[]} />);
    expect(screen.getByText('aucun journal pour le moment')).toBeInTheDocument();
  });
});
