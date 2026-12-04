import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatusDot } from './StatusDot';

describe('StatusDot', () => {
  it('expose un role img nommé par le label obligatoire', () => {
    render(<StatusDot status="online" label="Proxy opérationnel" />);
    expect(screen.getByRole('img', { name: 'Proxy opérationnel' })).toBeInTheDocument();
  });

  it('applique la couleur de chaque statut sur le point décoratif', () => {
    const { container } = render(<StatusDot status="error" label="Hors service" />);
    const dot = container.querySelector('[aria-hidden="true"]');
    expect(dot).toHaveClass('bg-danger');
    expect(dot).toHaveAttribute('data-status', 'error');
  });

  it('ajoute l’animation de pulsation quand pulse est activé', () => {
    const { container } = render(<StatusDot status="busy" label="En cours" pulse />);
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass('animate-pulse-glow');
  });

  it('n’anime pas le point par défaut', () => {
    const { container } = render(<StatusDot status="offline" label="Hors ligne" />);
    expect(container.querySelector('[aria-hidden="true"]')).not.toHaveClass('animate-pulse-glow');
  });
});
