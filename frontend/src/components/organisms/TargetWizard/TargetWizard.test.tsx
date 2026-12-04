import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EMPTY_TARGET_DRAFT, TargetWizard, validateTargetStep } from './TargetWizard';

const filled = {
  ...EMPTY_TARGET_DRAFT,
  name: 'market nv-01',
  url: 'https://nv-01.onion/market',
  listSelector: 'div.product-card',
  itemSelector: 'h2.title',
};

async function reachReview(user: ReturnType<typeof userEvent.setup>): Promise<void> {
  await user.click(screen.getByRole('button', { name: 'suivant' }));
  await user.click(screen.getByRole('button', { name: 'suivant' }));
  await user.click(screen.getByRole('button', { name: 'suivant' }));
}

describe('TargetWizard', () => {
  it('affiche la première étape et son indicateur', () => {
    render(<TargetWizard />);

    expect(screen.getByRole('heading', { name: 'nouvelle cible' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Nom de la cible/)).toBeInTheDocument();
    expect(screen.getByLabelText(/URL de départ/)).toBeInTheDocument();

    const steps = screen.getByRole('list', { name: 'Étapes de création' });
    expect(steps.querySelector('[aria-current="step"]')).toHaveTextContent('cible');
    expect(screen.getByRole('progressbar', { name: 'avancement' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    );
  });

  it('bloque le passage à l’étape suivante si la cible est invalide', async () => {
    const user = userEvent.setup();
    const onStepChange = vi.fn();
    render(<TargetWizard onStepChange={onStepChange} />);

    await user.type(screen.getByLabelText(/Nom de la cible/), 'ab');
    await user.type(screen.getByLabelText(/URL de départ/), 'pas une url');
    await user.click(screen.getByRole('button', { name: 'suivant' }));

    expect(screen.getByText('Le nom doit contenir au moins 3 caractères.')).toBeInTheDocument();
    expect(screen.getByText(/URL invalide/)).toBeInTheDocument();
    expect(onStepChange).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/URL de départ/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('conserve les valeurs lors du retour en arrière', async () => {
    const user = userEvent.setup();
    render(<TargetWizard />);

    await user.type(screen.getByLabelText(/Nom de la cible/), 'mon market');
    await user.type(screen.getByLabelText(/URL de départ/), 'http://exemple.onion');
    await user.click(screen.getByRole('button', { name: 'suivant' }));

    expect(screen.getByLabelText(/Sélecteur de liste/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Nom de la cible/)).toBeNull();

    await user.click(screen.getByRole('button', { name: 'précédent' }));
    expect(screen.getByLabelText(/Nom de la cible/)).toHaveValue('mon market');
  });

  it('valide les sélecteurs puis les options numériques', async () => {
    const user = userEvent.setup();
    render(<TargetWizard initialValues={{ name: 'x cible', url: 'http://a.onion' }} />);

    await user.click(screen.getByRole('button', { name: 'suivant' }));
    await user.click(screen.getByRole('button', { name: 'suivant' }));
    expect(screen.getByText('Un sélecteur de liste est requis.')).toBeInTheDocument();
    expect(screen.getByText('Un sélecteur d’élément est requis.')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Sélecteur de liste/), '.card');
    await user.type(screen.getByLabelText(/Sélecteur d’élément/), 'h2');
    await user.click(screen.getByRole('button', { name: 'suivant' }));

    const depth = screen.getByLabelText(/Profondeur/);
    await user.clear(depth);
    await user.type(depth, '40');
    await user.click(screen.getByRole('button', { name: 'suivant' }));
    expect(screen.getByText(/profondeur doit être comprise/)).toBeInTheDocument();
  });

  it('soumet le récapitulatif complet', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TargetWizard initialValues={filled} onSubmit={onSubmit} />);

    await reachReview(user);

    expect(screen.getByText('market nv-01')).toBeInTheDocument();
    expect(screen.getByText('https://nv-01.onion/market')).toBeInTheDocument();
    expect(screen.getByText('activés')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'créer la cible' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0]?.[0]).toMatchObject({
      name: 'market nv-01',
      url: 'https://nv-01.onion/market',
      listSelector: 'div.product-card',
      itemSelector: 'h2.title',
      useProxy: true,
    });
  });

  it('respecte l’étape contrôlée et remonte les changements d’étape', async () => {
    const user = userEvent.setup();
    const onStepChange = vi.fn();
    render(<TargetWizard step={1} initialValues={filled} onStepChange={onStepChange} />);

    expect(screen.getByLabelText(/Sélecteur de liste/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'suivant' }));
    expect(onStepChange).toHaveBeenCalledWith(2, expect.objectContaining({ depth: 3 }));
    // Étape contrôlée : sans changement de prop, on reste sur place.
    expect(screen.getByLabelText(/Sélecteur de liste/)).toBeInTheDocument();
  });

  it('déclenche l’annulation et retourne les erreurs de validation', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    render(<TargetWizard onCancel={onCancel} />);

    await user.click(screen.getByRole('button', { name: 'annuler' }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    const errors = validateTargetStep(0, {
      ...EMPTY_TARGET_DRAFT,
      name: 'cible ok',
      url: 'ftp://x',
    });
    expect(errors.url).toBeDefined();
    expect(errors.name).toBeUndefined();
  });
});
