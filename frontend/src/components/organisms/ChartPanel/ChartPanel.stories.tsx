import type { Meta, StoryObj } from '@storybook/react';
import { ChartPanel, type ChartDatum } from './ChartPanel';

const data: ChartDatum[] = Array.from({ length: 24 }, (_, hour) => ({
  heure: `${String(hour).padStart(2, '0')}:00`,
  pages: 40 + Math.round(Math.sin(hour / 3) * 25) + hour * 2,
  erreurs: 1 + (hour % 5),
}));

const series = [
  { key: 'pages', label: 'pages/min', color: 'matrix' as const },
  { key: 'erreurs', label: 'erreurs', color: 'danger' as const },
];

const meta = {
  title: 'Organisms/ChartPanel',
  component: ChartPanel,
  tags: ['autodocs'],
  args: {
    title: 'débit de scraping',
    data,
    series,
    xKey: 'heure',
    range: '24h',
    onRangeChange: () => {},
    unit: 'pages',
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-[680px] p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChartPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ligne: Story = {};

export const Aire: Story = { args: { type: 'area' } };

export const Barres: Story = { args: { type: 'bar' } };

export const UneSerie: Story = {
  args: { series: [{ key: 'pages', label: 'pages/min' }] },
};

export const Vide: Story = { args: { data: [] } };

export const Chargement: Story = { args: { loading: true } };

export const SansPeriode: Story = { args: { range: undefined } };
