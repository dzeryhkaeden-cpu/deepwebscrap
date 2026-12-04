import type { Meta, StoryObj } from '@storybook/react';
import { SelectorPicker, type SelectorCandidate } from './SelectorPicker';

const candidates: SelectorCandidate[] = [
  {
    id: 'title',
    label: 'Titre du produit',
    selector: 'h2.product-title',
    matches: 24,
    sample: 'Clé USB chiffrée 64 Go',
  },
  { id: 'price', label: 'Prix', selector: '.price > span', matches: 24, sample: '0.0042 BTC' },
  { id: 'vendor', label: 'Vendeur', selector: '[data-role="vendor"]', matches: 21 },
  { id: 'rating', label: 'Note', selector: '.rating__value', matches: 18 },
  { id: 'shipping', label: 'Livraison', selector: 'dl.shipping dd', matches: 12 },
];

const meta = {
  title: 'Organisms/SelectorPicker',
  component: SelectorPicker,
  tags: ['autodocs'],
  args: {
    candidates,
    onToggle: () => {},
    onChange: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-[520px] p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SelectorPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Vide: Story = {};

export const Selection: Story = {
  args: { defaultSelected: ['h2.product-title', '.price > span'] },
};

export const Controle: Story = {
  args: { selected: ['[data-role="vendor"]'] },
};

export const MaximumAtteint: Story = {
  args: {
    defaultSelected: [
      'h2.product-title',
      '.price > span',
      '[data-role="vendor"]',
      '.rating__value',
    ],
    maxSelected: 4,
  },
};

export const Recherche: Story = {
  args: { defaultSelected: ['h2.product-title'] },
  parameters: { docs: { description: { story: 'Taper « prix » filtre la liste.' } } },
};

export const SansAjoutManuel: Story = {
  args: { allowManual: false },
};
