import { useEffect } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { useToastStore } from '@/store/toastStore';
import { ToastViewport } from './ToastViewport';

const toasts = [
  {
    id: 'a',
    variant: 'success' as const,
    title: 'job terminé',
    description: '12 480 pages extraites en 21 min.',
    duration: 0,
  },
  {
    id: 'b',
    variant: 'warning' as const,
    title: 'proxy dégradé',
    description: '198.51.100.7 répond en 1 240 ms.',
    duration: 0,
  },
  {
    id: 'c',
    variant: 'error' as const,
    title: 'connexion perdue',
    description: 'Le circuit tor a été interrompu.',
    duration: 0,
  },
];

const meta = {
  title: 'Organisms/ToastViewport',
  component: ToastViewport,
  tags: ['autodocs'],
  args: { toasts, onDismiss: () => {}, position: 'bottom-right' },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ToastViewport>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empilees: Story = {};

export const UneSeule: Story = { args: { toasts: toasts.slice(0, 1) } };

export const EnHautAGauche: Story = { args: { position: 'top-left' } };

export const Limitees: Story = { args: { limit: 2 } };

export const Vide: Story = { args: { toasts: [] } };

export const DepuisLeStore: Story = {
  args: { toasts: undefined },
  render: () => {
    function Demo() {
      const pushToast = useToastStore((state) => state.pushToast);
      useEffect(() => {
        pushToast({ variant: 'info', title: 'store connecté', description: 'File zustand.' });
        pushToast({ variant: 'success', title: 'prêt', duration: 0 });
      }, [pushToast]);
      return <ToastViewport />;
    }
    return <Demo />;
  },
};
