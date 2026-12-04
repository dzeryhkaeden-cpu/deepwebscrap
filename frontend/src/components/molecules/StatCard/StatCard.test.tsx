import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatCard } from './StatCard';

describe('StatCard', () => {
  it('affiche le libellé, la valeur et l’unité', () => {
    render(<StatCard label="Jobs actifs" value={12} unit="jobs" />);
    expect(screen.getByRole('heading', { name: 'Jobs actifs' })).toBeInTheDocument();
    expect(screen.getByText('12')).toBeInTheDocument();
    expect(screen.getByText('jobs')).toBeInTheDocument();
  });

  it('colore une hausse en vert et une baisse en rouge', () => {
    const { rerender } = render(<StatCard label="Pages" value={1} delta={12.5} />);
    expect(screen.getByText('▲').parentElement).toHaveClass('text-matrix');
    expect(screen.getByText('+12.5%')).toBeInTheDocument();

    rerender(<StatCard label="Pages" value={1} delta={-3} />);
    expect(screen.getByText('▼').parentElement).toHaveClass('text-danger');
  });

  it('inverse la lecture du delta quand deltaInverted', () => {
    render(<StatCard label="Erreurs" value="3%" delta={4} deltaInverted />);
    expect(screen.getByText('▲').parentElement).toHaveClass('text-danger');
  });

  it('affiche un état loading avec curseur au lieu de la valeur', () => {
    const { container } = render(<StatCard label="Jobs" value={999} loading />);
    expect(screen.queryByText('999')).toBeNull();
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(screen.getByText('Chargement de la statistique')).toHaveClass('sr-only');
    expect(container.querySelector('section')).toHaveAttribute('aria-busy', 'true');
  });

  it('rend une sparkline décorative à partir des données', () => {
    const { container } = render(<StatCard label="Débit" value={10} sparkline={[1, 4, 2, 8]} />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg?.querySelector('polyline')?.getAttribute('points')?.split(' ')).toHaveLength(4);
  });

  it('affiche la pastille de statut avec son libellé', () => {
    render(<StatCard label="Proxys" value="18/20" status="warning" statusLabel="2 dégradés" />);
    expect(screen.getByRole('img', { name: '2 dégradés' })).toBeInTheDocument();
  });
});
