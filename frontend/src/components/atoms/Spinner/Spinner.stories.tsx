import type { Meta, StoryObj } from '@storybook/react';
import { Spinner } from './Spinner';

const meta = {
  title: 'Atoms/Spinner',
  component: Spinner,
  tags: ['autodocs'],
  args: {
    size: 'md',
    variant: 'glyph',
    label: 'Chargement en cours',
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    variant: { control: 'inline-radio', options: ['glyph', 'bar'] },
  },
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Glyph: Story = { args: { variant: 'glyph' } };

export const Bar: Story = { args: { variant: 'bar' } };

export const Sizes: Story = {
  render: () => (
    <div className="flex items-end gap-6 text-ink">
      <Spinner size="sm" />
      <Spinner size="md" />
      <Spinner size="lg" />
    </div>
  ),
};
