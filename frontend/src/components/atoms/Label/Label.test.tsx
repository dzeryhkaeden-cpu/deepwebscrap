import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Input } from '../Input';
import { Label } from './Label';

describe('Label', () => {
  it('associe le label à l’input via htmlFor et focus au clic', async () => {
    render(
      <>
        <Label htmlFor="target-url">URL de la cible</Label>
        <Input id="target-url" />
      </>,
    );
    const input = screen.getByLabelText('URL de la cible');
    await userEvent.click(screen.getByText('URL de la cible'));
    expect(input).toHaveFocus();
  });

  it('signale un champ obligatoire visuellement et en texte caché', () => {
    render(<Label required>Nom</Label>);
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('(obligatoire)')).toHaveClass('sr-only');
  });

  it('applique la variante muted', () => {
    render(<Label muted>Optionnel</Label>);
    expect(screen.getByText('Optionnel')).toHaveClass('text-mute');
  });

  it('ajoute le nom accessible complet sur l’input requis', () => {
    render(
      <>
        <Label htmlFor="email" required>
          Email
        </Label>
        <Input id="email" />
      </>,
    );
    expect(screen.getByRole('textbox')).toHaveAccessibleName('Email (obligatoire)');
  });
});
