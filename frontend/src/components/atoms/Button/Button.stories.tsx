import type { Meta, StoryObj } from '@storybook/react';
import { Play, Square, Trash2 } from 'lucide-react';
import { Icon } from '../Icon';
import { Button } from './Button';

const meta = {
  title: 'Atoms/Button',
  component: Button,
  tags: ['autodocs'],
  args: {
    children: 'Lancer le job',
    variant: 'primary',
    size: 'md',
    loading: false,
    fullWidth: false,
  },
  argTypes: {
    variant: { control: 'inline-radio', options: ['primary', 'secondary', 'ghost', 'danger'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    loading: { control: 'boolean' },
    fullWidth: { control: 'boolean' },
    iconLeft: { control: false },
    iconRight: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Primary: Story = { args: { variant: 'primary' } };

export const Secondary: Story = { args: { variant: 'secondary', children: 'Voir les logs' } };

export const Ghost: Story = { args: { variant: 'ghost', children: 'Annuler' } };

export const Danger: Story = {
  args: {
    variant: 'danger',
    children: 'Supprimer',
    iconLeft: <Icon icon={Trash2} size="sm" />,
  },
};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-3">
      <Button {...args} size="sm">
        Small
      </Button>
      <Button {...args} size="md">
        Medium
      </Button>
      <Button {...args} size="lg">
        Large
      </Button>
    </div>
  ),
};

export const WithIcons: Story = {
  args: {
    iconLeft: <Icon icon={Play} size="sm" />,
    iconRight: <Icon icon={Square} size="sm" />,
    children: 'Démarrer',
    variant: 'secondary',
  },
};

export const Loading: Story = {
  args: { loading: true, children: 'Extraction' },
};

export const Disabled: Story = {
  args: { disabled: true, children: 'Indisponible' },
};

export const FullWidth: Story = {
  args: { fullWidth: true, children: 'Nouvelle cible' },
};
