import type { Meta, StoryObj } from '@storybook/react';
import { Badge } from './Badge';

const meta = {
  title: 'Atoms/Badge',
  component: Badge,
  tags: ['autodocs'],
  args: {
    children: 'running',
    variant: 'neutral',
    dot: false,
    outline: false,
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['neutral', 'success', 'warning', 'danger', 'info'] },
    dot: { control: 'boolean' },
    outline: { control: 'boolean' },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Neutral: Story = { args: { variant: 'neutral' } };

export const Success: Story = { args: { variant: 'success', children: 'healthy' } };

export const Warning: Story = { args: { variant: 'warning', children: 'throttled' } };

export const Danger: Story = { args: { variant: 'danger', children: 'failed' } };

export const Info: Story = { args: { variant: 'info', children: 'queued' } };

export const WithDot: Story = {
  render: () => (
    <div className="flex gap-3">
      <Badge variant="success" dot>
        online
      </Badge>
      <Badge variant="warning" dot>
        slow
      </Badge>
      <Badge variant="danger" dot>
        down
      </Badge>
    </div>
  ),
};

export const Outline: Story = {
  render: () => (
    <div className="flex gap-3">
      <Badge variant="success" outline dot>
        online
      </Badge>
      <Badge variant="info" outline dot>
        proxied
      </Badge>
      <Badge variant="neutral" outline dot>
        idle
      </Badge>
    </div>
  ),
};
