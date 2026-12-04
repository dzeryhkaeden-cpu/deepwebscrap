import type { Meta, StoryObj } from '@storybook/react';
import { Copy, Pause, Play, RotateCcw, Square, Trash2 } from 'lucide-react';
import { Button, Icon } from '@/components/atoms';
import { DropdownMenu, type DropdownMenuGroup } from './DropdownMenu';

const groups: DropdownMenuGroup[] = [
  {
    id: 'run',
    label: 'Exécution',
    entries: [
      {
        id: 'start',
        label: 'Démarrer',
        icon: <Icon icon={Play} size="sm" />,
        shortcut: ['Enter'],
      },
      {
        id: 'pause',
        label: 'Mettre en pause',
        icon: <Icon icon={Pause} size="sm" />,
        shortcut: ['P'],
      },
      {
        id: 'stop',
        label: 'Arrêter',
        icon: <Icon icon={Square} size="sm" />,
        shortcut: ['S'],
        disabled: true,
      },
    ],
  },
  {
    id: 'manage',
    label: 'Gestion',
    entries: [
      { id: 'retry', label: 'Relancer', icon: <Icon icon={RotateCcw} size="sm" /> },
      { id: 'copy', label: 'Copier l’ID', icon: <Icon icon={Copy} size="sm" /> },
      { type: 'separator', id: 'sep-1' },
      {
        id: 'delete',
        label: 'Supprimer le job',
        icon: <Icon icon={Trash2} size="sm" />,
        danger: true,
      },
    ],
  },
];

const meta = {
  title: 'Molecules/DropdownMenu',
  component: DropdownMenu,
  tags: ['autodocs'],
  args: {
    trigger: <Button variant="secondary">Actions</Button>,
    groups,
    align: 'end',
  },
  argTypes: {
    align: { control: 'inline-radio', options: ['start', 'center', 'end'] },
    trigger: { control: false },
    groups: { control: false },
    onSelect: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="flex h-[280px] items-start justify-center pt-8">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Secondary: Story = {
  args: { trigger: <Button variant="secondary">Gérer le job</Button> },
};

export const WithDangerItem: Story = {
  args: {
    trigger: <Button variant="danger">Zone critique</Button>,
    groups: [groups[1]!],
  },
};

export const IconTrigger: Story = {
  args: {
    trigger: (
      <Button variant="ghost" aria-label="Plus d'actions">
        ⋯
      </Button>
    ),
  },
};
