import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Spinner } from './Spinner';

describe('Spinner', () => {
  it('expose un statut accessible avec un libellé par défaut', () => {
    render(<Spinner />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Chargement en cours')).toHaveClass('sr-only');
  });

  it('accepte un libellé personnalisé annoncé par la région live', () => {
    render(<Spinner label="Connexion au proxy" />);
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Connexion au proxy');
    expect(screen.getByText('Connexion au proxy')).toHaveClass('sr-only');
    expect(status).toHaveAttribute('aria-live', 'polite');
  });

  it('rend les quatre glyphes en variante glyph et les marque décoratifs', () => {
    const { container } = render(<Spinner variant="glyph" />);
    const glyphs = container.querySelectorAll('.dws-spinner__frame');
    expect(glyphs).toHaveLength(4);
    expect(Array.from(glyphs).map((node) => node.textContent)).toEqual(['|', '/', '-', '\\']);
    glyphs.forEach((glyph) => expect(glyph.parentElement).toHaveAttribute('aria-hidden', 'true'));
  });

  it('rend une barre clignotante en variante bar', () => {
    const { container } = render(<Spinner variant="bar" />);
    const bar = container.querySelector('.animate-caret');
    expect(bar).not.toBeNull();
    expect(bar).toHaveAttribute('aria-hidden', 'true');
  });
});
