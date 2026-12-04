import type { Meta, StoryObj } from '@storybook/react';
import { Database, Radar, ShieldAlert, Terminal, Wifi } from 'lucide-react';
import { Icon } from './Icon';

const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  tags: ['autodocs'],
  args: {
    icon: Terminal,
    size: 'md',
    color: 'ink',
  },
  argTypes: {
    icon: { control: false },
    size: { control: 'inline-radio', options: ['xs', 'sm', 'md', 'lg'] },
    color: { control: 'inline-radio', options: ['matrix', 'cyan', 'amber', 'danger', 'ink', 'mute'] },
    title: { control: 'text' },
  },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-end gap-6">
      <Icon {...args} size="xs" />
      <Icon {...args} size="sm" />
      <Icon {...args} size="md" />
      <Icon {...args} size="lg" />
    </div>
  ),
};

export const Palette: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      <Icon icon={Database} color="matrix" size="lg" />
      <Icon icon={Wifi} color="cyan" size="lg" />
      <Icon icon={Radar} color="amber" size="lg" />
      <Icon icon={ShieldAlert} color="danger" size="lg" />
      <Icon icon={Terminal} color="mute" size="lg" />
    </div>
  ),
};

export const Meaningful: Story = {
  args: {
    icon: ShieldAlert,
    color: 'danger',
    title: 'Proxy compromis',
    size: 'lg',
  },
};
