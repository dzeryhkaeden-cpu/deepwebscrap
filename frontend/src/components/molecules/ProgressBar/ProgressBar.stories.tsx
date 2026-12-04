import type { Meta, StoryObj } from '@storybook/react';
import { ProgressBar } from './ProgressBar';

const meta = {
  title: 'Molecules/ProgressBar',
  component: ProgressBar,
  tags: ['autodocs'],
  args: {
    value: 42,
    max: 100,
    label: 'Pages extraites',
    appearance: 'segments',
    variant: 'matrix',
    indeterminate: false,
    showValue: true,
    segments: 20,
  },
  argTypes: {
    appearance: { control: 'inline-radio', options: ['segments', 'line'] },
    variant: { control: 'inline-radio', options: ['matrix', 'cyan', 'amber', 'danger'] },
    indeterminate: { control: 'boolean' },
    showValue: { control: 'boolean' },
    value: { control: { type: 'range', min: 0, max: 100, step: 1 } },
  },
  decorators: [
    (Story) => (
      <div className="w-[420px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Segments: Story = {};

export const Line: Story = { args: { appearance: 'line', value: 68 } };

export const Indeterminate: Story = { args: { indeterminate: true } };

export const Complete: Story = { args: { value: 100, variant: 'matrix' } };

export const Warning: Story = { args: { value: 82, variant: 'amber', label: 'Quota mensuel' } };

export const Danger: Story = { args: { value: 97, variant: 'danger', label: 'Mémoire worker' } };

export const Overflow: Story = { args: { value: 150, label: 'Clamp 0-100' } };

export const WithoutLabel: Story = { args: { label: undefined, value: 25 } };
