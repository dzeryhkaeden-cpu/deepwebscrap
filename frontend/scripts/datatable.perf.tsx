import { cleanup, render } from '@testing-library/react';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { DataTable, type DataTableColumn } from '@/components/organisms/DataTable';

interface Row {
  id: string;
  url: string;
  status: number;
  title: string;
  duration: number;
}

const columns: DataTableColumn<Row>[] = [
  { id: 'url', header: 'URL', size: 300 },
  { id: 'status', header: 'Statut', size: 90, numeric: true },
  { id: 'title', header: 'Titre', size: 240 },
  { id: 'duration', header: 'Durée', size: 110, numeric: true },
];

const rows: Row[] = Array.from({ length: 100_000 }, (_, index) => ({
  id: `row-${index}`,
  url: `https://nv-${(index % 997) + 1}.onion/market/page/${index}`,
  status: index % 7 === 0 ? 404 : 200,
  title: `Annonce ${index}`,
  duration: 40 + ((index * 37) % 2400),
}));

// jsdom n'a pas de moteur de mise en page : viewport simulé pour le virtualiseur.
vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(720);
vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1200);

afterAll(() => {
  cleanup();
});

describe('DataTable — performance 100k lignes', () => {
  it('mesure le rendu initial', () => {
    const heapBefore = process.memoryUsage().heapUsed;
    const startedAt = performance.now();

    const { container } = render(
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(row) => row.id}
        selectable
        height={720}
        ariaLabel="Mesure 100k"
      />,
    );

    const elapsedMs = performance.now() - startedAt;

    const domNodes = container.querySelectorAll('*').length;
    const mountedRows = container.querySelectorAll('[role="row"]').length;
    const totalRows = Number(container.querySelector('[role="grid"]')?.getAttribute('aria-rowcount'));
    const heapDeltaMb = (process.memoryUsage().heapUsed - heapBefore) / 1024 / 1024;

    // Sortie brute, relevée telle quelle dans le rapport.
    console.log(
      `[PERF] rendu initial 100k: ${elapsedMs.toFixed(1)} ms | noeuds DOM: ${domNodes} | lignes montées: ${mountedRows} | aria-rowcount: ${totalRows} | heap: ${heapDeltaMb.toFixed(1)} Mo`,
    );

    expect(mountedRows).toBeGreaterThan(3);
    expect(mountedRows).toBeLessThan(80);
  });
});
