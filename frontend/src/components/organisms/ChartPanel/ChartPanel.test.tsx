import type { ComponentProps } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChartPanel, type ChartDatum } from './ChartPanel';

const data: ChartDatum[] = [
  { heure: '10:00', pages: 120, erreurs: 2 },
  { heure: '11:00', pages: 180, erreurs: 4 },
  { heure: '12:00', pages: 210, erreurs: 1 },
];

const series = [
  { key: 'pages', label: 'pages/min', color: 'matrix' as const },
  { key: 'erreurs', label: 'erreurs', color: 'danger' as const },
];

function setup(overrides: Partial<ComponentProps<typeof ChartPanel>> = {}) {
  return render(
    <ChartPanel title="débit" data={data} series={series} xKey="heure" {...overrides} />,
  );
}

describe('ChartPanel', () => {
  it('affiche le titre, la légende et la dernière valeur', () => {
    setup({ unit: 'pages' });

    expect(screen.getByRole('heading', { name: 'débit' })).toBeInTheDocument();
    expect(screen.getByText('(pages)')).toBeInTheDocument();

    const legend = screen.getByRole('list', { name: 'Séries' });
    expect(within(legend).getByText('pages/min')).toBeInTheDocument();
    expect(within(legend).getByText('erreurs')).toBeInTheDocument();
    expect(within(legend).getByText('210')).toBeInTheDocument();
    expect(within(legend).getByText('1')).toBeInTheDocument();
    expect(screen.getByText('3 points')).toBeInTheDocument();
  });

  it('expose les données dans un tableau accessible', () => {
    setup();

    const table = screen.getByRole('table', { name: 'débit' });
    expect(within(table).getByRole('columnheader', { name: 'heure' })).toBeInTheDocument();
    expect(within(table).getByRole('columnheader', { name: 'pages/min' })).toBeInTheDocument();
    expect(within(table).getByRole('rowheader', { name: '11:00' })).toBeInTheDocument();
    expect(within(table).getByRole('cell', { name: '180' })).toBeInTheDocument();
    expect(within(table).getAllByRole('row')).toHaveLength(4);
  });

  it('gère le sélecteur de période', async () => {
    const user = userEvent.setup();
    const onRangeChange = vi.fn();
    setup({ range: '24h', onRangeChange });

    expect(screen.getByRole('button', { name: '24h' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(screen.getByRole('button', { name: '7j' }));
    expect(onRangeChange).toHaveBeenCalledWith('7j');
  });

  it('affiche l’état vide sans tableau ni légende de valeurs', () => {
    setup({ data: [] });

    expect(screen.getByText(/aucune donnée sur la période/)).toBeInTheDocument();
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('0 point')).toBeInTheDocument();
  });

  it('affiche le chargement et masque les données', () => {
    setup({ loading: true });

    expect(screen.getByRole('status')).toHaveTextContent('Chargement du graphique');
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByRole('region', { name: 'débit' })).toHaveAttribute('aria-busy', 'true');
  });

  it('rend les trois types de graphique', () => {
    const { rerender } = render(
      <ChartPanel title="débit" data={data} series={series} xKey="heure" type="line" />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();

    rerender(
      <ChartPanel title="débit" data={data} series={series} xKey="heure" type="area" />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();

    rerender(
      <ChartPanel title="débit" data={data} series={series} xKey="heure" type="bar" />,
    );
    expect(screen.getByRole('table')).toBeInTheDocument();
  });
});
