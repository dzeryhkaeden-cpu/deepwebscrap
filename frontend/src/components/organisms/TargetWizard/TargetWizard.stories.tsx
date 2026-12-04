import type { Meta, StoryObj } from '@storybook/react';
import { EMPTY_TARGET_DRAFT, TargetWizard } from './TargetWizard';

const filled = {
  ...EMPTY_TARGET_DRAFT,
  name: 'market nv-01',
  url: 'https://nv-01.onion/market',
  listSelector: 'div.product-card',
  itemSelector: 'h2.title',
  depth: 5,
  concurrency: 8,
};

const meta = {
  title: 'Organisms/TargetWizard',
  component: TargetWizard,
  tags: ['autodocs'],
  args: {
    onStepChange: () => {},
    onSubmit: () => {},
    onChange: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-[560px] p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TargetWizard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Cible: Story = {};

export const Selecteurs: Story = {
  args: { step: 1, initialValues: filled },
};

export const Options: Story = {
  args: { step: 2, initialValues: filled },
};

export const Recapitulatif: Story = {
  args: { step: 3, initialValues: filled },
};

export const Validation: Story = {
  args: { initialValues: { ...EMPTY_TARGET_DRAFT, name: 'ab', url: 'pas une url' } },
};

export const EnvoiEnCours: Story = {
  args: { step: 3, initialValues: filled, submitting: true },
};

export const AvecAnnulation: Story = {
  args: { step: 1, initialValues: filled, onCancel: () => {} },
};
