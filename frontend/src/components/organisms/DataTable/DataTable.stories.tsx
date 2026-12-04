import type { ComponentType } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Badge } from '@/components/atoms';
import { DataTable, type DataTableColumn, type DataTableProps } from './DataTable';

interface ResultRow {
  id: string;
  url: string;
  status: number;
  title: string;
  duration: number;
  proxy: string;
}

const STATUS_CODES = [200, 200, 200, 200, 301, 403, 404, 500] as const;
const PROXIES = ['tor-nl-01', 'tor-de-03', 'socks5-fr-02', 'tor-se-04'] as const;

const columns: DataTableColumn<ResultRow>[] = [
  { id: 'url', header: 'URL', size: 300, cell: (row) => <span className="truncate text-matrix">{row.url}</span> },
  {
    id: 'status',
    header: 'Statut',
    size: 90,
    numeric: true,
    cell: (row) => (
      <Badge variant={row.status < 300 ? 'success' : row.status < 400 ? 'info' : 'danger'}>
        {row.status}
      </Badge>
    ),
  },
  { id: 'title', header: 'Titre', size: 240 },
  { id: 'duration', header: 'Durée (ms)', size: 110, numeric: true },
  { id: 'proxy', header: 'Proxy', size: 140 },
];

function makeRows(count: number): ResultRow[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `row-${index}`,
    url: `https://nv-${(index % 997) + 1}.onion/market/page/${index}`,
    status: STATUS_CODES[index % STATUS_CODES.length] ?? 200,
    title: `Annonce ${index} — accès ${index % 7 === 0 ? 'restreint' : 'public'}`,
    duration: 40 + ((index * 37) % 2400),
    proxy: PROXIES[index % PROXIES.length] ?? 'tor-nl-01',
  }));
}

const Component = DataTable as ComponentType<DataTableProps<ResultRow>>;

const meta = {
  title: 'Organisms/DataTable',
  component: Component,
  tags: ['autodocs'],
  args: {
    columns,
    data: makeRows(40),
    getRowId: (row: ResultRow) => row.id,
    selectable: true,
    height: 420,
    ariaLabel: 'Résultats du crawl',
    onSelectionChange: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-full max-w-5xl p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<DataTableProps<ResultRow>>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CentKMilleLignes: Story = {
  name: '100 000 lignes',
  args: { data: makeRows(100_000), height: 520 },
  parameters: {
    docs: {
      description: {
        story: 'Virtualisation TanStack : seules les lignes visibles sont montées.',
      },
    },
  },
};

export const Loading: Story = { args: { loading: true } };

export const Empty: Story = { args: { data: [], emptyMessage: 'aucun résultat pour ce job' } };

export const ErrorState: Story = {
  args: { error: 'Connexion au worker perdue (code 1006).', onRetry: () => {} },
};

export const JsonView: Story = { args: { defaultView: 'json', data: makeRows(10) } };

export const SansSelection: Story = { args: { selectable: false } };
