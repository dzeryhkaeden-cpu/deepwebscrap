import type { Meta, StoryObj } from '@storybook/react';
import { ToastItem } from './ToastItem';

const meta = {
  title: 'Molecules/ToastItem',
  component: ToastItem,
  tags: ['autodocs'],
  args: {
    variant: 'info',
    title: 'Job démarré',
    description: 'Le worker 01 a pris en charge la cible nv-01.',
    duration: 5000,
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['success', 'info', 'warning', 'error'] },
    duration: { control: { type: 'number', min: 0, max: 20000, step: 500 } },
    onClose: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-[380px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ToastItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Success: Story = {
  args: { variant: 'success', title: 'Export terminé', description: '4 218 lignes écrites dans results.csv' },
};

export const Info: Story = {
  args: { variant: 'info', title: 'Nouveau circuit Tor', description: 'Sortie : 185.220.101.4 (NL)' },
};

export const Warning: Story = {
  args: {
    variant: 'warning',
    title: 'Quota bientôt atteint',
    description: '82 % des pages du plan mensuel consommées.',
  },
};

export const Error: Story = {
  args: {
    variant: 'error',
    title: 'Job interrompu',
    description: 'SSRF bloqué : la cible résout vers 127.0.0.1.',
    duration: 0,
  },
};

export const Stack: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <ToastItem variant="success" title="Cible vérifiée" description="robots.txt respecté." />
      <ToastItem variant="warning" title="Latence proxy" description="842 ms sur proxy-de-01." />
      <ToastItem variant="error" title="Job échoué" description="Timeout après 30 s." duration={0} />
    </div>
  ),
};
