import type { Meta, StoryObj } from '@storybook/react';
import { Cursor } from './Cursor';

const meta = {
  title: 'Atoms/Cursor',
  component: Cursor,
  tags: ['autodocs'],
  args: {
    as: 'inline',
    char: '▌',
  },
  argTypes: {
    as: { control: 'inline-radio', options: ['inline', 'block'] },
    char: { control: 'text' },
  },
} satisfies Meta<typeof Cursor>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Inline: Story = {
  render: (args) => (
    <p className="font-mono text-sm text-ink">
      root@deepweb:~$ scrape --target example.com <Cursor {...args} />
    </p>
  ),
};

export const Block: Story = {
  args: { as: 'block' },
  render: (args) => (
    <div className="w-48 border border-line bg-surface p-2 font-mono text-xs">
      <span className="text-mute">$ awaiting input</span>
      <Cursor {...args} />
    </div>
  ),
};

export const Underscore: Story = { args: { char: '_' } };
