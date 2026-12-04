import type { Meta, StoryObj } from '@storybook/react';
import { Kbd } from './Kbd';

const meta = {
  title: 'Atoms/Kbd',
  component: Kbd,
  tags: ['autodocs'],
  args: {
    keys: ['Ctrl', 'K'],
    size: 'md',
  },
  argTypes: {
    keys: { control: 'object' },
    size: { control: 'inline-radio', options: ['sm', 'md'] },
  },
} satisfies Meta<typeof Kbd>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Single: Story = { args: { keys: ['Esc'] } };

export const Sequence: Story = { args: { keys: ['Ctrl', 'Shift', 'P'] } };

export const Shortcuts: Story = {
  render: () => (
    <div className="flex flex-col gap-3 text-xs text-ink/70">
      <span className="flex items-center justify-between gap-8">
        Palette de commandes <Kbd keys={['Ctrl', 'K']} />
      </span>
      <span className="flex items-center justify-between gap-8">
        Nouveau job <Kbd keys={['N']} />
      </span>
      <span className="flex items-center justify-between gap-8">
        Arrêter tous les jobs <Kbd keys={['Ctrl', 'Shift', 'X']} />
      </span>
    </div>
  ),
};
