import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SelectorPicker, isValidSelector, type SelectorCandidate } from './SelectorPicker';

const candidates: SelectorCandidate[] = [
  { id: 'title', label: 'Titre du produit', selector: 'h2.product-title', matches: 24 },
  { id: 'price', label: 'Prix', selector: '.price > span', matches: 12 },
  { id: 'vendor', label: 'Vendeur', selector: '[data-role="vendor"]', matches: 8 },
];

describe('SelectorPicker', () => {
  it('affiche les candidats et le résumé de sélection', () => {
    render(<SelectorPicker candidates={candidates} />);

    expect(screen.getByRole('heading', { name: 'sélecteurs' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Titre du produit/ })).not.toBeChecked();
    expect(screen.getByText(/0 sélecteur · 0 correspondance/)).toBeInTheDocument();
  });

  it('sélectionne un candidat et cumule ses correspondances', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const onToggle = vi.fn();
    render(
      <SelectorPicker candidates={candidates} onChange={onChange} onToggle={onToggle} />,
    );

    await user.click(screen.getByRole('checkbox', { name: /Titre du produit/ }));

    expect(screen.getByRole('checkbox', { name: /Titre du produit/ })).toBeChecked();
    expect(screen.getByText(/1 sélecteur · 24 correspondances/)).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledWith(['h2.product-title']);
    expect(onToggle).toHaveBeenCalledWith('h2.product-title', true);

    await user.click(screen.getByRole('checkbox', { name: /Titre du produit/ }));
    expect(screen.getByText(/0 sélecteur · 0 correspondance/)).toBeInTheDocument();
    expect(onToggle).toHaveBeenLastCalledWith('h2.product-title', false);
  });

  it('filtre la liste et affiche l’état vide', async () => {
    const user = userEvent.setup();
    render(<SelectorPicker candidates={candidates} />);

    await user.type(screen.getByLabelText('Filtrer les sélecteurs'), 'prix');
    expect(screen.getByRole('checkbox', { name: /Prix/ })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: /Vendeur/ })).toBeNull();

    await user.clear(screen.getByLabelText('Filtrer les sélecteurs'));
    await user.type(screen.getByLabelText('Filtrer les sélecteurs'), 'zzz');
    expect(screen.getByText(/aucun sélecteur ne correspond/)).toBeInTheDocument();
  });

  it('sélectionne tout le visible sans dépasser le maximum', async () => {
    const user = userEvent.setup();
    render(<SelectorPicker candidates={candidates} maxSelected={2} />);

    await user.click(screen.getByRole('button', { name: 'tout sélectionner' }));

    expect(screen.getByRole('checkbox', { name: /Titre du produit/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Prix/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Vendeur/ })).not.toBeChecked();
    expect(screen.getByRole('alert')).toHaveTextContent('Maximum 2 sélecteurs.');
  });

  it('ajoute et retire un sélecteur manuel', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SelectorPicker candidates={candidates} onChange={onChange} />);

    await user.type(screen.getByLabelText('Sélecteur personnalisé'), '.stock > b');
    await user.click(screen.getByRole('button', { name: 'ajouter' }));

    expect(screen.getByText('.stock > b')).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(['.stock > b']);

    await user.click(screen.getByRole('button', { name: 'Retirer le sélecteur .stock > b' }));
    expect(onChange).toHaveBeenLastCalledWith([]);
    expect(screen.getByText(/0 sélecteur · 0 correspondance/)).toBeInTheDocument();
  });

  it('refuse un sélecteur invalide', async () => {
    const user = userEvent.setup();
    render(<SelectorPicker candidates={candidates} />);

    await user.type(screen.getByLabelText('Sélecteur personnalisé'), 'a;color:red');
    await user.click(screen.getByRole('button', { name: 'ajouter' }));

    expect(screen.getByRole('alert')).toHaveTextContent('Sélecteur CSS invalide.');
    expect(isValidSelector('a;color:red')).toBe(false);
    expect(isValidSelector('.price > span')).toBe(true);
  });

  it('respecte la sélection contrôlée et tout effacer', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const selected = ['h2.product-title'];
    render(
      <SelectorPicker candidates={candidates} selected={selected} onChange={onChange} />,
    );

    expect(screen.getByRole('checkbox', { name: /Titre du produit/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'tout effacer' }));

    expect(onChange).toHaveBeenCalledWith([]);
    // Contrôlée : la case reste cochée, le parent décide.
    expect(screen.getByRole('checkbox', { name: /Titre du produit/ })).toBeChecked();
  });
});
