import type { Meta, StoryObj } from '@storybook/react';
import {
  Bell,
  Database,
  FileText,
  Gauge,
  LayoutDashboard,
  ListChecks,
  Network,
  Radar,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Sidebar, type SidebarGroup } from './Sidebar';

const groups: SidebarGroup[] = [
  {
    id: 'monitoring',
    label: 'Supervision',
    items: [
      { id: 'dashboard', label: 'Tableau de bord', href: '/', icon: LayoutDashboard, shortcut: ['g', 'd'] },
      { id: 'jobs', label: 'Jobs', href: '/jobs', icon: ListChecks, shortcut: ['g', 'j'], badge: '3' },
      { id: 'logs', label: 'Journaux', href: '/logs', icon: FileText },
      { id: 'alerts', label: 'Alertes', href: '/alerts', icon: Bell, badge: '2' },
    ],
  },
  {
    id: 'data',
    label: 'Données',
    items: [
      { id: 'targets', label: 'Cibles', href: '/targets', icon: Radar },
      { id: 'results', label: 'Résultats', href: '/results', icon: Database },
      { id: 'selectors', label: 'Sélecteurs', href: '/selectors', icon: Network },
    ],
  },
  {
    id: 'system',
    label: 'Système',
    items: [
      { id: 'proxies', label: 'Proxys', href: '/proxies', icon: ShieldCheck, roles: ['admin', 'analyste'] },
      { id: 'metrics', label: 'Métriques', href: '/metrics', icon: Gauge, roles: ['admin'] },
      { id: 'users', label: 'Utilisateurs', href: '/users', icon: Users, roles: ['admin'] },
      { id: 'settings', label: 'Réglages', href: '/settings', icon: Settings, roles: ['admin', 'analyste'] },
    ],
  },
];

const meta = {
  title: 'Organisms/Sidebar',
  component: Sidebar,
  tags: ['autodocs'],
  args: {
    groups,
    role: 'admin',
    activeHref: '/jobs',
    onNavigate: () => {},
    footer: (
      <p className="px-1 font-mono text-2xs text-mute">
        v1.0.0 · <span className="text-matrix">session secure</span>
      </p>
    ),
  },
  argTypes: {
    role: { control: 'inline-radio', options: ['admin', 'analyste', 'lecteur'] },
    collapsed: { control: 'boolean' },
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="flex h-[620px] bg-bg">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Sidebar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Admin: Story = { args: { role: 'admin', activeHref: '/users' } };

export const Analyste: Story = { args: { role: 'analyste', activeHref: '/results' } };

export const Lecteur: Story = { args: { role: 'lecteur', activeHref: '/' } };

export const Collapsed: Story = { args: { collapsed: true } };

export const CollapsedAnalyste: Story = { args: { collapsed: true, role: 'analyste' } };
