import type { Meta, StoryObj } from '@storybook/react';
import { StatCard } from './StatCard';

const meta = {
  title: 'Molecules/StatCard',
  component: StatCard,
  tags: ['autodocs'],
  args: {
    label: 'Jobs actifs',
    value: 12,
    unit: 'jobs',
    accent: 'matrix',
    loading: false,
  },
  argTypes: {
    accent: { control: 'inline-radio', options: ['matrix', 'cyan', 'amber', 'danger'] },
    loading: { control: 'boolean' },
    sparkline: { control: 'object' },
    status: { control: 'inline-radio', options: ['online', 'offline', 'busy', 'warning', 'error'] },
  },
  decorators: [
    (Story) => (
      <div className="w-[260px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Loading: Story = { args: { loading: true } };

export const PositiveDelta: Story = {
  args: { delta: 12.5, deltaSuffix: '%', sparkline: [4, 6, 5, 9, 12, 11, 14] },
};

export const NegativeDelta: Story = {
  args: { delta: -8.2, label: 'Taux d’erreur', value: '3,1', unit: '%', accent: 'danger' },
};

export const InvertedDelta: Story = {
  args: {
    label: 'Taux d’erreur',
    value: '3,1',
    unit: '%',
    delta: -8.2,
    deltaInverted: true,
    accent: 'danger',
  },
};

export const WithSparkline: Story = {
  args: {
    label: 'Pages / min',
    value: 148,
    unit: 'ppm',
    accent: 'cyan',
    delta: 4.1,
    sparkline: [80, 92, 88, 110, 128, 121, 138, 148],
  },
};

export const WithStatus: Story = {
  args: {
    label: 'Proxys sains',
    value: '18/20',
    status: 'warning',
    statusLabel: '2 proxys dégradés',
    accent: 'amber',
    footer: 'dernier contrôle il y a 42 s',
  },
};

export const Grid: Story = {
  render: () => (
    <div className="grid w-[560px] grid-cols-2 gap-3">
      <StatCard label="Jobs actifs" value={12} delta={8.4} accent="matrix" sparkline={[3, 5, 4, 8, 12]} />
      <StatCard label="Pages / min" value={148} accent="cyan" delta={4.1} sparkline={[80, 92, 128, 148]} />
      <StatCard label="Taux d’erreur" value="3,1" unit="%" accent="danger" delta={-2.4} deltaInverted />
      <StatCard label="Proxys" value="18/20" accent="amber" status="warning" statusLabel="2 dégradés" />
    </div>
  ),
};
