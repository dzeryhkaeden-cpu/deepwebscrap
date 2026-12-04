import { render, screen } from '@testing-library/react';
import { Database, Terminal } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { Icon } from './Icon';

describe('Icon', () => {
  it('rend un SVG décoratif par défaut', () => {
    const { container } = render(<Icon icon={Terminal} />);
    const svg = container.querySelector('svg');
    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).not.toHaveAttribute('role');
  });

  it('devient signifiant avec un titre', () => {
    render(<Icon icon={Terminal} title="Console" />);
    const icon = screen.getByRole('img', { name: 'Console' });
    expect(icon).toBeInTheDocument();
  });

  it('applique la taille en pixels et la couleur tokenisée', () => {
    const { container } = render(<Icon icon={Database} size="lg" color="cyan" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('width', '20');
    expect(svg).toHaveAttribute('height', '20');
    expect(svg).toHaveClass('text-cyan');
  });

  it('accepte une classe personnalisée sans perdre les classes de base', () => {
    const { container } = render(<Icon icon={Terminal} className="ml-2" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveClass('ml-2');
    expect(svg).toHaveClass('shrink-0');
  });
});
