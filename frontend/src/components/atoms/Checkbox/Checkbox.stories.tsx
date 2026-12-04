import type { Meta, StoryObj } from '@storybook/react';
import { Checkbox } from './Checkbox';

const meta = {
  title: 'Atoms/Checkbox',
  component: Checkbox,
  tags: ['autodocs'],
  args: {
    label: 'Respecter robots.txt',
    size: 'md',
    indeterminate: false,
    disabled: false,
    defaultChecked: false,
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md'] },
    indeterminate: { control: 'boolean' },
    disabled: { control: 'boolean' },
    label: { control: 'text' },
  },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Unchecked: Story = {};

export const Checked: Story = { args: { defaultChecked: true } };

export const Indeterminate: Story = { args: { indeterminate: true, label: 'Sélection partielle' } };

export const Disabled: Story = { args: { disabled: true, defaultChecked: true } };

export const Group: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Checkbox defaultChecked label="Sitemap" />
      <Checkbox label="Pagination" />
      <Checkbox indeterminate label="Liens sortants" />
    </div>
  ),
};
