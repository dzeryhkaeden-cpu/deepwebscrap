import type { Meta, StoryObj } from '@storybook/react';
import { Input } from '../Input';
import { Label } from './Label';

const meta = {
  title: 'Atoms/Label',
  component: Label,
  tags: ['autodocs'],
  args: {
    children: 'URL de la cible',
    required: false,
    muted: false,
  },
  argTypes: {
    required: { control: 'boolean' },
    muted: { control: 'boolean' },
  },
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Required: Story = { args: { required: true } };

export const Muted: Story = { args: { muted: true, children: 'Optionnel' } };

export const Associated: Story = {
  render: (args) => (
    <div className="flex w-[380px] flex-col gap-2">
      <Label {...args} htmlFor="target-url" required>
        URL de la cible
      </Label>
      <Input id="target-url" prompt placeholder="https://example.com" />
    </div>
  ),
};
