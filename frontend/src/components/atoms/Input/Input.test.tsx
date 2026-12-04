import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Input } from './Input';

describe('Input', () => {
  it('rend un champ texte accessible et transmet la saisie', async () => {
    const onChange = vi.fn();
    render(<Input aria-label="URL" onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'URL' });
    await userEvent.type(input, 'https://example.com');
    expect(input).toHaveValue('https://example.com');
    expect(onChange).toHaveBeenCalled();
  });

  it('affiche le préfixe terminal en décoratif', () => {
    const { container } = render(<Input prompt aria-label="Commande" />);
    const prompt = container.textContent?.startsWith('>');
    expect(prompt).toBe(true);
    expect(container.querySelector('[aria-hidden="true"]')).toHaveTextContent('>');
  });

  it('marque l’erreur via aria-invalid', () => {
    render(<Input error aria-label="Email" />);
    expect(screen.getByRole('textbox')).toHaveAttribute('aria-invalid', 'true');
  });

  it('désactive le champ et la bascule de mot de passe', () => {
    render(<Input type="password" disabled aria-label="Mot de passe" />);
    expect(screen.getByLabelText('Mot de passe')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Afficher le mot de passe' })).toBeDisabled();
  });

  it('bascule la visibilité d’un mot de passe', async () => {
    render(<Input type="password" defaultValue="secret" aria-label="Mot de passe" />);
    const input = screen.getByLabelText('Mot de passe');
    expect(input).toHaveAttribute('type', 'password');

    const toggle = screen.getByRole('button', { name: 'Afficher le mot de passe' });
    expect(toggle).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(toggle);
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Masquer le mot de passe' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('transmet la ref à l’input natif', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} aria-label="Cible" />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });
});
