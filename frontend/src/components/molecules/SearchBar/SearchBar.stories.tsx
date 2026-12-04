import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from '@storybook/test';
import { SearchBar } from './SearchBar';

const meta = {
  title: 'Molecules/SearchBar',
  component: SearchBar,
  tags: ['autodocs'],
  args: {
    placeholder: 'Rechercher une cible, un job…',
    debounceMs: 300,
    loading: false,
    disabled: false,
    shortcut: '/',
  },
  argTypes: {
    debounceMs: { control: { type: 'number', min: 0, max: 2000, step: 50 } },
    loading: { control: 'boolean' },
    disabled: { control: 'boolean' },
    onSearch: { control: false },
    shortcut: { control: 'text' },
  },
  decorators: [
    (Story) => (
      <div className="w-[480px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SearchBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Empty: Story = {};

export const Filled: Story = { args: { defaultValue: 'example.com' } };

export const Loading: Story = { args: { defaultValue: 'proxy', loading: true } };

export const Disabled: Story = { args: { disabled: true, defaultValue: 'cible verrouillée' } };

export const CustomShortcut: Story = { args: { shortcut: 'F' } };

export const DebouncedSearch: Story = {
  args: { onSearch: () => undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('searchbox');
    await userEvent.type(input, 'nv-01', { delay: 30 });
    await expect(input).toHaveValue('nv-01');
    // Laisse le debounce de 300 ms se déclencher.
    await new Promise((resolve) => setTimeout(resolve, 450));
    await expect(canvas.getByRole('button', { name: 'Effacer la recherche' })).toBeVisible();
  },
};

export const Controlled: Story = {
  render: (args) => {
    function ControlledExample(): JSX.Element {
      const [value, setValue] = useState('log');
      const [lastSearch, setLastSearch] = useState('');
      return (
        <div className="flex flex-col gap-3">
          <SearchBar
            {...args}
            value={value}
            onValueChange={setValue}
            onSearch={setLastSearch}
          />
          <p className="font-mono text-2xs text-mute">
            dernière recherche : {lastSearch || '—'}
          </p>
        </div>
      );
    }
    return <ControlledExample />;
  },
};
