import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Divider } from './Divider';

describe('Divider', () => {
  it('expose un séparateur horizontal', () => {
    render(<Divider />);
    const separator = screen.getByRole('separator');
    expect(separator).toHaveAttribute('aria-orientation', 'horizontal');
  });

  it('expose un séparateur vertical', () => {
    render(<Divider orientation="vertical" />);
    expect(screen.getByRole('separator')).toHaveAttribute('aria-orientation', 'vertical');
  });

  it('affiche un libellé centré entre deux traits', () => {
    const { container } = render(<Divider label="journal" />);
    expect(screen.getByText('journal')).toBeInTheDocument();
    expect(container.querySelectorAll('span[aria-hidden="true"]')).toHaveLength(2);
  });

  it('applique le variant glow', () => {
    const { container } = render(<Divider variant="glow" />);
    expect(container.querySelector('span')).toHaveClass('shadow-neon-soft');
  });

  it('passe en pointillés avec dashed', () => {
    const { container } = render(<Divider variant="dashed" />);
    expect(container.querySelector('span')).toHaveClass('border-dashed');
  });
});
