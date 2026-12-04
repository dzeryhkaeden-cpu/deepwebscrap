import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button', () => {
  it('rend un bouton de type button par défaut avec son libellé', () => {
    render(<Button>Lancer</Button>);
    const button = screen.getByRole('button', { name: 'Lancer' });
    expect(button).toHaveAttribute('type', 'button');
    expect(button).toHaveClass('uppercase');
  });

  it('applique les classes du variant demandé', () => {
    render(<Button variant="danger">Supprimer</Button>);
    expect(screen.getByRole('button')).toHaveClass('text-danger');
  });

  it('transmet le clic quand il est actif', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Exécuter</Button>);
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('passe en loading : désactivé, aria-busy et spinner affiché', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Extraction
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(onClick).not.toHaveBeenCalled();
  });

  it('reste inactif quand disabled sans loading', () => {
    render(<Button disabled>Bloqué</Button>);
    expect(screen.getByRole('button')).toBeDisabled();
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('marque les icônes décoratives et applique fullWidth', () => {
    render(
      <Button iconLeft={<span>+</span>} fullWidth>
        Ajouter
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button).toHaveClass('w-full');
    expect(button.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });

  it('est activable au clavier', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Valider</Button>);
    await userEvent.tab();
    expect(screen.getByRole('button')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
