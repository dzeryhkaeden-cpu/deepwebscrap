import type { Meta, StoryObj } from '@storybook/react';
import { StatusDot } from './StatusDot';

const meta = {
  title: 'Atoms/StatusDot',
  component: StatusDot,
  tags: ['autodocs'],
  args: {
    status: 'online',
    label: 'Proxy opérationnel',
    pulse: false,
    size: 'md',
  },
  argTypes: {
    status: { control: 'inline-radio', options: ['online', 'offline', 'busy', 'warning', 'error'] },
    pulse: { control: 'boolean' },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
    label: { control: 'text' },
  },
} satisfies Meta<typeof StatusDot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Online: Story = { args: { status: 'online', label: 'En ligne' } };

export const Offline: Story = { args: { status: 'offline', label: 'Hors ligne' } };

export const Busy: Story = { args: { status: 'busy', label: 'Saturation', pulse: true } };

export const Warning: Story = { args: { status: 'warning', label: 'Latence élevée', pulse: true } };

export const Error: Story = { args: { status: 'error', label: 'Circuit rompu', pulse: true } };

export const Inline: Story = {
  render: () => (
    <ul className="flex flex-col gap-2 font-mono text-xs text-ink/80">
      <li className="flex items-center gap-2">
        <StatusDot status="online" label="En ligne" /> proxy-de-01
      </li>
      <li className="flex items-center gap-2">
        <StatusDot status="busy" label="Saturation" pulse /> proxy-nl-04
      </li>
      <li className="flex items-center gap-2">
        <StatusDot status="error" label="Hors service" /> proxy-ru-02
      </li>
    </ul>
  ),
};
