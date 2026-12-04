import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from './ProgressBar';

describe('ProgressBar', () => {
  it('expose les valeurs aria et le pourcentage', () => {
    render(<ProgressBar value={42} label="Pages" />);
    const bar = screen.getByRole('progressbar', { name: 'Pages' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '100');
    expect(bar).toHaveAttribute('aria-valuenow', '42');
    expect(bar).toHaveAttribute('aria-valuetext', '42 %');
    expect(screen.getByText('42%')).toBeInTheDocument();
  });

  it('clampe les valeurs hors bornes', () => {
    const { rerender } = render(<ProgressBar value={150} label="Haut" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');

    rerender(<ProgressBar value={-20} label="Bas" />);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('passe en mode indéterminé sans aria-valuenow', () => {
    render(<ProgressBar indeterminate label="Extraction" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar).toHaveAttribute('aria-busy', 'true');
    expect(bar).toHaveAttribute('aria-valuetext', 'En cours');
    expect(screen.getByText('···')).toBeInTheDocument();
  });

  it('rend le bon nombre de segments remplis', () => {
    const { container } = render(<ProgressBar value={50} segments={10} showValue={false} />);
    const glyphs = container.querySelector('[aria-hidden="true"]')?.textContent ?? '';
    expect(glyphs).toBe('█████░░░░░');
  });

  it('respecte un maximum personnalisé', () => {
    render(<ProgressBar value={5} max={20} label="Batch" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuemax', '20');
    expect(bar).toHaveAttribute('aria-valuenow', '5');
    expect(bar).toHaveAttribute('aria-valuetext', '25 %');
  });
});
