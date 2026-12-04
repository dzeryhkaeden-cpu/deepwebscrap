import type { Meta, StoryObj } from '@storybook/react';
import { Button } from '@/components/atoms';
import { Topbar } from './Topbar';

const meta = {
  title: 'Organisms/Topbar',
  component: Topbar,
  tags: ['autodocs'],
  args: {
    title: 'Tableau de bord',
    subtitle: 'nv-01 · 12 jobs actifs · 148 pages/min',
    wsStatus: 'online',
    user: { name: 'operator', role: 'admin' },
    onSearch: () => {},
    onOpenPalette: () => {},
    onUserAction: () => {},
  },
  argTypes: {
    wsStatus: { control: 'inline-radio', options: ['online', 'offline', 'busy', 'warning', 'error'] },
    animateTitle: { control: 'boolean' },
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof Topbar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Typewriter: Story = {
  args: { animateTitle: true, title: 'Initialisation de la session sécurisée' },
};

export const Offline: Story = {
  args: { wsStatus: 'offline', wsLabel: 'hors ligne · reconnexion 3/5' },
};

export const Reconnecting: Story = {
  args: { wsStatus: 'busy', wsLabel: 'reconnexion…' },
};

export const WithActions: Story = {
  args: {
    title: 'Jobs',
    actions: (
      <Button size="sm" variant="primary">
        nouveau job
      </Button>
    ),
  },
};

export const Analyste: Story = {
  args: {
    title: 'Résultats',
    user: { name: 'analyste_02', role: 'analyste' },
    wsStatus: 'warning',
  },
};
