import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import {
  FileDown,
  LayoutDashboard,
  ListChecks,
  Play,
  Plus,
  Radar,
  Settings,
  ShieldCheck,
} from 'lucide-react';
import { CommandPalette, type CommandPaletteGroup } from './CommandPalette';

const groups: CommandPaletteGroup[] = [
  {
    id: 'navigation',
    label: 'Navigation',
    actions: [
      {
        id: 'nav.dashboard',
        label: 'Tableau de bord',
        icon: LayoutDashboard,
        hint: '/',
        keywords: ['accueil', 'stats'],
        shortcut: ['g', 'd'],
      },
      {
        id: 'nav.jobs',
        label: 'Jobs de scraping',
        icon: ListChecks,
        hint: '/jobs',
        shortcut: ['g', 'j'],
      },
      {
        id: 'nav.targets',
        label: 'Cibles',
        icon: Radar,
        hint: '/targets',
        shortcut: ['g', 't'],
      },
    ],
  },
  {
    id: 'actions',
    label: 'Actions',
    actions: [
      { id: 'action.new', label: 'Nouvelle cible', icon: Plus, shortcut: ['n'] },
      { id: 'action.start', label: 'Démarrer le job sélectionné', icon: Play },
      { id: 'action.export', label: 'Exporter les résultats', icon: FileDown },
      {
        id: 'action.purge',
        label: 'Purger les journaux',
        icon: ShieldCheck,
        disabled: true,
      },
    ],
  },
  {
    id: 'system',
    label: 'Système',
    actions: [
      { id: 'system.settings', label: 'Préférences', icon: Settings, shortcut: [','] },
      { id: 'system.proxy', label: 'Tester les proxies', icon: ShieldCheck },
    ],
  },
];

const meta = {
  title: 'Organisms/CommandPalette',
  component: CommandPalette,
  tags: ['autodocs'],
  args: {
    groups,
    onSelect: () => {},
  },
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof CommandPalette>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ouverte: Story = {
  args: { open: true, onOpenChange: () => {} },
};

export const Interactive: Story = {
  args: { open: undefined },
  render: () => {
    const [open, setOpen] = useState(true);
    return (
      <div className="p-4">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded border border-line-strong px-3 py-1 font-mono text-xs text-ink"
        >
          ouvrir la palette (Ctrl+K)
        </button>
        <CommandPalette groups={groups} open={open} onOpenChange={setOpen} />
      </div>
    );
  },
};

export const Vide: Story = {
  args: { open: true, groups: [] },
};
