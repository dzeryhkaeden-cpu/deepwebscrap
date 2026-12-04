import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LogLine } from './LogLine';

describe('LogLine', () => {
  it('affiche l’horodatage, le niveau coloré et la source', () => {
    render(
      <LogLine timestamp="14:32:07" level="WARN" source="fetcher" message="429 reçu" />,
    );
    expect(screen.getByText('14:32:07')).toBeInTheDocument();
    expect(screen.getByText('[WARN]')).toHaveClass('text-amber');
    expect(screen.getByText('fetcher')).toBeInTheDocument();
    expect(document.querySelector('[data-level="WARN"]')).not.toBeNull();
  });

  it('surligne le terme recherché', () => {
    const { container } = render(
      <LogLine timestamp="1" level="INFO" message="Page scrapée avec succès" highlight="succès" />,
    );
    const mark = container.querySelector('mark');
    expect(mark).toHaveTextContent('succès');
    expect(mark).toHaveClass('text-matrix');
  });

  it('déplie les détails multi-lignes au clavier', async () => {
    render(
      <LogLine
        timestamp="1"
        level="ERR"
        message="Timeout"
        details="TimeoutError: 30000 ms"
      />,
    );
    const toggle = screen.getByRole('button', { expanded: false });
    expect(screen.queryByText(/TimeoutError/)).toBeNull();

    toggle.focus();
    await userEvent.keyboard('{Enter}');

    expect(screen.getByRole('button', { expanded: true })).toBeInTheDocument();
    expect(screen.getByText(/TimeoutError: 30000 ms/)).toBeInTheDocument();
  });

  it('copie la ligne et notifie l’appelant', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    const onCopy = vi.fn();

    render(
      <LogLine
        timestamp="14:32"
        level="INFO"
        source="api"
        message="Job créé"
        copyable
        onCopy={onCopy}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Copier la ligne de journal' }));

    expect(writeText).toHaveBeenCalledWith('14:32 [INFO] [api] Job créé');
    expect(onCopy).toHaveBeenCalledWith('14:32 [INFO] [api] Job créé');
  });

  it('n’affiche pas de bouton de copie sans copyable', () => {
    render(<LogLine timestamp="1" level="DEBUG" message="trace" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
