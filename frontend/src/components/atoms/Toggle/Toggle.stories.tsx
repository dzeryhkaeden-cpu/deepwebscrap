import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { Toggle } from './Toggle';

const meta = {
  title: 'Atoms/Toggle',
  component: Toggle,
  tags: ['autodocs'],
  args: {
    checked: false,
    label: 'Effets CRT',
    size: 'md',
    disabled: false,
  },
  argTypes: {
    checked: { control: 'boolean' },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
    disabled: { control: 'boolean' },
    onCheckedChange: { control: false },
  },
  render: (args) => {
    const [checked, setChecked] = useState(args.checked);
    return <Toggle {...args} checked={checked} onCheckedChange={setChecked} />;
  },
} satisfies Meta<typeof Toggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Off: Story = {};

export const On: Story = { args: { checked: true } };

export const Disabled: Story = { args: { disabled: true, checked: true } };

export const Sizes: Story = {
  render: () => {
    const [sm, setSm] = useState(true);
    const [md, setMd] = useState(false);
    return (
      <div className="flex items-center gap-6">
        <Toggle size="sm" checked={sm} onCheckedChange={setSm} label="Scanlines" />
        <Toggle size="md" checked={md} onCheckedChange={setMd} label="Vignette" />
      </div>
    );
  },
};
