import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DataTable, type DataTableColumn } from './DataTable';

/**
 * jsdom ne calcule aucune mise en page : on simule un viewport de 960×480 pour
 * que le virtualiseur (qui lit clientHeight/clientWidth) ait une taille.
 */
beforeEach(() => {
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(480);
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(960);
});

interface Row {
  id: string;
  name: string;
  score: number;
  status: string;
}

const columns: DataTableColumn<Row>[] = [
  { id: 'name', header: 'Nom' },
  { id: 'score', header: 'Score', numeric: true },
  { id: 'status', header: 'Statut' },
];

const data: Row[] = [
  { id: 'r1', name: 'alpha', score: 10, status: 'done' },
  { id: 'r2', name: 'beta', score: 30, status: 'failed' },
  { id: 'r3', name: 'gamma', score: 20, status: 'done' },
];

function firstCellOfFirstDataRow(): HTMLElement {
  const rows = screen.getAllByRole('row');
  const firstRow = rows[1];
  if (!firstRow) throw new Error('aucune ligne de données rendue');
  const cells = within(firstRow).getAllByRole('gridcell');
  const cell = cells[0];
  if (!cell) throw new Error('aucune cellule rendue');
  return cell;
}

describe('DataTable', () => {
  it('rend les lignes et expose role="grid"', () => {
    render(
      <DataTable columns={columns} data={data} getRowId={(row) => row.id} ariaLabel="Résultats" />,
    );

    expect(screen.getByRole('grid', { name: 'Résultats' })).toBeInTheDocument();
    expect(screen.getByRole('grid')).toHaveAttribute('aria-rowcount', '4');
    expect(screen.getByRole('grid')).toHaveAttribute('aria-colcount', '3');
    expect(firstCellOfFirstDataRow()).toHaveTextContent('alpha');
  });

  it('trie une colonne au clic et met à jour aria-sort', async () => {
    const user = userEvent.setup();
    render(<DataTable columns={columns} data={data} getRowId={(row) => row.id} />);

    await user.click(screen.getByRole('button', { name: 'Trier par Nom' }));

    expect(screen.getByRole('columnheader', { name: /Nom/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(firstCellOfFirstDataRow()).toHaveTextContent('alpha');

    await user.click(screen.getByRole('button', { name: 'Trier par Nom' }));
    expect(screen.getByRole('columnheader', { name: /Nom/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );
    expect(firstCellOfFirstDataRow()).toHaveTextContent('gamma');
  });

  it('filtre par colonne', async () => {
    const user = userEvent.setup();
    render(<DataTable columns={columns} data={data} getRowId={(row) => row.id} />);

    await user.type(screen.getByRole('textbox', { name: 'Filtrer Nom' }), 'bet');

    expect(screen.getByText('1 ligne')).toBeInTheDocument();
    expect(firstCellOfFirstDataRow()).toHaveTextContent('beta');
  });

  it('sélectionne des lignes et remonte les identifiants', async () => {
    const user = userEvent.setup();
    const onSelectionChange = vi.fn();
    render(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        selectable
        onSelectionChange={onSelectionChange}
      />,
    );

    await user.click(screen.getByRole('checkbox', { name: 'Sélectionner la ligne 1' }));
    await waitFor(() => expect(onSelectionChange).toHaveBeenLastCalledWith(['r1']));

    await user.click(screen.getByRole('checkbox', { name: 'Tout sélectionner' }));
    await waitFor(() => expect(onSelectionChange).toHaveBeenLastCalledWith(['r1', 'r2', 'r3']));
  });

  it('ne monte qu’une fraction des 5 000 lignes (virtualisation)', () => {
    const big: Row[] = Array.from({ length: 5000 }, (_, index) => ({
      id: `row-${index}`,
      name: `cible-${index}`,
      score: index,
      status: index % 2 === 0 ? 'done' : 'queued',
    }));

    render(<DataTable columns={columns} data={big} getRowId={(row) => row.id} />);

    const renderedRows = screen.getAllByRole('row').length;
    expect(renderedRows).toBeGreaterThan(3);
    expect(renderedRows).toBeLessThan(80);
    expect(renderedRows).toBeLessThan(big.length / 10);
  });

  it('déplace le focus cellule par cellule au clavier', async () => {
    render(<DataTable columns={columns} data={data} getRowId={(row) => row.id} />);

    const start = document.querySelector<HTMLElement>('[data-cell="0-0"]');
    expect(start).not.toBeNull();
    if (!start) return;

    fireEvent.keyDown(start, { key: 'ArrowRight' });

    await waitFor(() => {
      expect(document.querySelector<HTMLElement>('[data-cell="0-1"]')).toHaveFocus();
    });

    fireEvent.keyDown(document.querySelector<HTMLElement>('[data-cell="0-1"]') as HTMLElement, {
      key: 'ArrowDown',
    });

    await waitFor(() => {
      expect(document.querySelector<HTMLElement>('[data-cell="1-1"]')).toHaveFocus();
    });
  });

  it('bascule en vue JSON', async () => {
    const user = userEvent.setup();
    render(<DataTable columns={columns} data={data} getRowId={(row) => row.id} />);

    await user.click(screen.getByRole('button', { name: 'JSON' }));

    const pre = screen.getByLabelText('Lignes au format JSON');
    expect(pre).toHaveTextContent('"name": "alpha"');
    expect(screen.getByRole('button', { name: 'JSON' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('affiche les états vide, chargement et erreur', () => {
    const { rerender } = render(
      <DataTable columns={columns} data={[]} getRowId={(row) => row.id} emptyMessage="rien ici" />,
    );
    expect(screen.getByText('rien ici')).toBeInTheDocument();

    rerender(<DataTable columns={columns} data={data} getRowId={(row) => row.id} loading />);
    expect(screen.getByRole('status')).toHaveTextContent('chargement des lignes');

    const onRetry = vi.fn();
    rerender(
      <DataTable
        columns={columns}
        data={data}
        getRowId={(row) => row.id}
        error="connexion perdue"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('connexion perdue');
    fireEvent.click(screen.getByRole('button', { name: 'réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
