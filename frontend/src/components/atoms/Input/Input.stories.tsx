import type { Meta, StoryObj } from '@storybook/react';
import { AtSign, Search } from 'lucide-react';
import { Icon } from '../Icon';
import { Input } from './Input';

const meta = {
  title: 'Atoms/Input',
  component: Input,
  tags: ['autodocs'],
  args: {
    placeholder: 'https://example.com',
    size: 'md',
    error: false,
    prompt: false,
    disabled: false,
  },
  argTypes: {
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    error: { control: 'boolean' },
    prompt: { control: 'boolean' },
    disabled: { control: 'boolean' },
    iconLeft: { control: false },
    iconRight: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-[420px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Default: Story = {};

export const WithPrompt: Story = { args: { prompt: true, placeholder: 'target add https://…' } };

export const Error: Story = {
  args: { error: true, defaultValue: 'not-a-url', prompt: true },
};

export const Disabled: Story = { args: { disabled: true, defaultValue: 'verrouillé' } };

export const Password: Story = {
  args: { type: 'password', defaultValue: 'deepweb-2026', placeholder: 'Mot de passe' },
};

export const WithIcons: Story = {
  args: {
    iconLeft: <Icon icon={Search} size="sm" />,
    iconRight: <Icon icon={AtSign} size="sm" />,
    placeholder: 'Rechercher une cible',
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col gap-3">
      <Input {...args} size="sm" placeholder="sm" />
      <Input {...args} size="md" placeholder="md" />
      <Input {...args} size="lg" placeholder="lg" />
    </div>
  ),
};
