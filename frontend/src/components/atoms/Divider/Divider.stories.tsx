import type { Meta, StoryObj } from '@storybook/react';
import { Divider } from './Divider';

const meta = {
  title: 'Atoms/Divider',
  component: Divider,
  tags: ['autodocs'],
  args: {
    orientation: 'horizontal',
    variant: 'solid',
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: ['horizontal', 'vertical'] },
    variant: { control: 'inline-radio', options: ['solid', 'dashed', 'glow'] },
    label: { control: 'text' },
  },
  decorators: [
    (Story) => (
      <div className="w-[460px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Divider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Solid: Story = { args: { variant: 'solid' } };

export const Dashed: Story = { args: { variant: 'dashed' } };

export const Glow: Story = { args: { variant: 'glow' } };

export const WithLabel: Story = { args: { label: 'journal du job', variant: 'solid' } };

export const Vertical: Story = {
  args: { orientation: 'vertical' },
  decorators: [
    (Story) => (
      <div className="flex h-24 items-stretch gap-4">
        <span className="text-xs text-mute">gauche</span>
        <Story />
        <span className="text-xs text-mute">droite</span>
      </div>
    ),
  ],
};
