import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Checkbox, Input } from '@/components/atoms';
import { FormField } from './FormField';

describe('FormField', () => {
  it('associe le libellé au contrôle et décrit l’aide', () => {
    render(
      <FormField label="URL" description="Adresse de départ du crawl.">
        <Input />
      </FormField>,
    );

    const input = screen.getByLabelText('URL');
    const help = screen.getByText('Adresse de départ du crawl.');
    expect(input).toHaveAttribute('aria-describedby', help.id);
    expect(help.id).not.toBe('');
  });

  it('relie l’erreur, son annonce et aria-invalid', () => {
    render(
      <FormField label="Email" error="Adresse invalide">
        <Input />
      </FormField>,
    );

    const input = screen.getByLabelText('Email');
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Adresse invalide');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(alert.id);
  });

  it('décrit à la fois l’aide et l’erreur quand les deux existent', () => {
    render(
      <FormField label="URL" description="Aide" error="Requis">
        <Input />
      </FormField>,
    );
    const input = screen.getByLabelText('URL');
    const ids = input.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids).toHaveLength(2);
    expect(ids).toContain(screen.getByText('Aide').id);
    expect(ids).toContain(screen.getByRole('alert').id);
  });

  it('propage required au contrôle et au libellé', () => {
    render(
      <FormField label="Cible" required>
        <Input />
      </FormField>,
    );
    const input = screen.getByRole('textbox');
    expect(input).toBeRequired();
    expect(input).toHaveAccessibleName(/Cible/);
    expect(screen.getByText('(obligatoire)')).toHaveClass('sr-only');
  });

  it('conserve l’id fourni par l’enfant', () => {
    render(
      <FormField label="Cible">
        <Input id="custom-id" />
      </FormField>,
    );
    expect(screen.getByLabelText('Cible')).toHaveAttribute('id', 'custom-id');
  });

  it('fonctionne avec une Checkbox comme contrôle', async () => {
    render(
      <FormField label="Robots" description="Respecte robots.txt">
        <Checkbox label="Activé" />
      </FormField>,
    );
    // Le FormField et le Checkbox fournissent chacun un libellé : le nom
    // accessible concatène les deux, cas normal d'un contrôle composite.
    const checkbox = screen.getByRole('checkbox', { name: /Activé/ });
    expect(checkbox).toHaveAttribute('aria-describedby');
    await userEvent.click(checkbox);
    expect(checkbox).toBeChecked();
  });
});
