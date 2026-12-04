import type { Meta, StoryObj } from '@storybook/react';
import { BootSequence } from './BootSequence';

const lines = [
  { id: 'kernel', text: 'chargement du noyau dws 1.0.0', meta: '12 ms' },
  { id: 'config', text: 'lecture de la configuration locale', status: 'ok' as const },
  { id: 'tor', text: 'bootstrap du circuit tor', meta: '3 sauts', status: 'ok' as const },
  { id: 'proxies', text: '4 proxies sur 6 disponibles', status: 'warn' as const },
  { id: 'db', text: 'connexion postgres', meta: 'pg://dws', status: 'ok' as const },
  { id: 'queue', text: 'file de jobs initialisée', status: 'ok' as const },
  { id: 'ws', text: 'flux temps réel armé', status: 'ok' as const },
];

const meta = {
  title: 'Organisms/BootSequence',
  component: BootSequence,
  tags: ['autodocs'],
  args: {
    lines,
    onComplete: () => {},
    onSkip: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-[620px] p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BootSequence>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Demarrage: Story = {};

export const Rapide: Story = { args: { lineDelay: 60 } };

export const EnPause: Story = { args: { autoStart: false } };

export const Echec: Story = {
  args: {
    lines: [
      ...lines.slice(0, 3),
      { id: 'proxy', text: 'proxy 198.51.100.7 injoignable', status: 'error' as const },
    ],
  },
};

export const SansTitre: Story = {
  args: { title: 'démarrage', subtitle: '' },
};
