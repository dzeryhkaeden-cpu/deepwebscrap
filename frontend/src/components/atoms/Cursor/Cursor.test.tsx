import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Cursor } from './Cursor';

describe('Cursor', () => {
  it('est masqué aux technologies d’assistance', () => {
    render(<Cursor />);
    const cursor = screen.getByText('▌');
    expect(cursor).toHaveAttribute('aria-hidden', 'true');
  });

  it('affiche le caractère par défaut et clignote', () => {
    render(<Cursor />);
    expect(screen.getByText('▌')).toHaveClass('animate-caret');
  });

  it('accepte un caractère personnalisé', () => {
    render(<Cursor char="_" />);
    expect(screen.getByText('_')).toBeInTheDocument();
  });

  it('passe en bloc avec as="block"', () => {
    render(<Cursor as="block" />);
    expect(screen.getByText('▌')).toHaveClass('block');
  });
});
