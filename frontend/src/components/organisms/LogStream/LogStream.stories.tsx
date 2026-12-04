import { useEffect, useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react';
import { LogStream, type LogEntry } from './LogStream';

const SOURCES = ['crawler', 'proxy-pool', 'worker-01', 'db'] as const;
const TEMPLATES = [
  'GET https://nv-%d.onion/market/page/%d → 200 (212 ms)',
  'circuit Tor renouvelé : sortie 185.220.101.%d',
  'proxy socks5-fr-02 dégradé (842 ms), retiré du pool',
  'page ignorée : robots.txt interdit /admin',
  'extraction terminée : 42 champs, 0 erreur',
] as const;

function entry(index: number): LogEntry {
  const template = TEMPLATES[index % TEMPLATES.length] ?? TEMPLATES[0];
  const level = index % 11 === 0 ? 'ERR' : index % 5 === 0 ? 'WARN' : index % 3 === 0 ? 'DEBUG' : 'INFO';
  return {
    id: `log-${index}`,
    timestamp: `12:00:${String(index % 60).padStart(2, '0')}`,
    level,
    source: SOURCES[index % SOURCES.length],
    message: template.replace('%d', String((index % 250) + 1)),
  };
}

const staticEntries: LogEntry[] = Array.from({ length: 60 }, (_, index) => entry(index));

function StreamingFixture(): JSX.Element {
  const [entries, setEntries] = useState<LogEntry[]>(() =>
    Array.from({ length: 30 }, (_, index) => ({ ...entry(index), id: `stream-${index}` })),
  );

  useEffect(() => {
    let index = 30;
    const timer = setInterval(() => {
      index += 1;
      setEntries((previous) => [
        ...previous,
        {
          ...entry(index),
          id: `stream-${index}`,
          timestamp: new Date().toISOString().slice(11, 19),
        },
      ]);
    }, 500);
    return () => clearInterval(timer);
  }, []);

  return <LogStream entries={entries} height={320} maxLines={200} />;
}

const meta = {
  title: 'Organisms/LogStream',
  component: LogStream,
  tags: ['autodocs'],
  args: {
    entries: staticEntries,
    height: 360,
    maxLines: 10_000,
    onCopy: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-full max-w-4xl p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LogStream>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FluxSimule: Story = {
  name: 'Flux simulé',
  render: () => <StreamingFixture />,
  parameters: {
    docs: {
      description: {
        story: 'Une ligne est poussée toutes les 500 ms, avec autoscroll et tampon borné à 200.',
      },
    },
  },
};

export const TamponPlafonne: Story = {
  name: 'Tampon plafonné',
  args: {
    maxLines: 20,
    entries: Array.from({ length: 120 }, (_, index) => ({
      ...entry(index),
      id: `cap-${index}`,
      timestamp: `12:${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}`,
    })),
  },
};

export const Vide: Story = { args: { entries: [] } };

export const HauteurReduite: Story = { args: { height: 160 } };
