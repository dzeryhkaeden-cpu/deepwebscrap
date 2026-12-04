import type { Meta, StoryObj } from '@storybook/react';
import { AlertFeed, type AlertItem } from './AlertFeed';

const now = Date.UTC(2026, 11, 4, 12, 0, 0);
const iso = (minutesAgo: number): string => new Date(now - minutesAgo * 60_000).toISOString();

const alerts: AlertItem[] = [
  {
    id: 'alert-1',
    severity: 'critical',
    message: 'SSRF bloqué : la cible nv-01 résout vers 127.0.0.1.',
    timestamp: iso(1),
    source: 'guard',
  },
  {
    id: 'alert-2',
    severity: 'warning',
    message: 'Proxy socks5-fr-02 : latence 842 ms sur les 10 derniers appels.',
    timestamp: iso(6),
    source: 'proxy-pool',
  },
  {
    id: 'alert-3',
    severity: 'info',
    message: 'Nouveau circuit Tor établi (sortie NL, 185.220.101.4).',
    timestamp: iso(18),
    source: 'tor',
  },
  {
    id: 'alert-4',
    severity: 'warning',
    message: 'Job nv-07 en pause automatique : 5 erreurs consécutives.',
    timestamp: iso(64),
    source: 'scheduler',
    acknowledged: true,
  },
];

const meta = {
  title: 'Organisms/AlertFeed',
  component: AlertFeed,
  tags: ['autodocs'],
  args: {
    alerts,
    now,
    onAcknowledge: () => {},
    onAcknowledgeAll: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-[440px] p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AlertFeed>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CriticalOnly: Story = { args: { defaultFilter: 'critical' } };

export const ToutesAcquittees: Story = {
  args: { alerts: alerts.map((alert) => ({ ...alert, acknowledged: true })) },
};

export const Vide: Story = { args: { alerts: [] } };

export const LongueListe: Story = {
  args: {
    alerts: Array.from({ length: 24 }, (_, index) => ({
      id: `long-${index}`,
      severity: index % 6 === 0 ? 'critical' : index % 3 === 0 ? 'warning' : 'info',
      message: `Événement de supervision #${index} sur le worker ${(index % 8) + 1}.`,
      timestamp: iso(index * 3),
      source: 'monitor',
      acknowledged: index % 4 === 0,
    })),
  },
};
