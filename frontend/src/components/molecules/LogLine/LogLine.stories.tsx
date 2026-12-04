import type { Meta, StoryObj } from '@storybook/react';
import { LogLine } from './LogLine';

const meta = {
  title: 'Molecules/LogLine',
  component: LogLine,
  tags: ['autodocs'],
  args: {
    timestamp: '14:32:07',
    level: 'INFO',
    source: 'worker-01',
    message: 'Page scrapée avec succès (200)',
    copyable: true,
  },
  argTypes: {
    level: { control: 'inline-radio', options: ['INFO', 'WARN', 'ERR', 'DEBUG'] },
    copyable: { control: 'boolean' },
    highlight: { control: 'text' },
    details: { control: 'text' },
  },
  decorators: [
    (Story) => (
      <div className="w-[640px] border border-line bg-bg p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LogLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Info: Story = { args: { level: 'INFO' } };

export const Warning: Story = {
  args: { level: 'WARN', message: '429 reçu, backoff de 2 s appliqué', source: 'fetcher' },
};

export const Error: Story = {
  args: {
    level: 'ERR',
    message: 'Échec de l’extraction sur 3 pages',
    source: 'worker-02',
  },
};

export const Debug: Story = {
  args: { level: 'DEBUG', message: 'Sélecteur résolu : article > h2', source: 'engine' },
};

export const AllLevels: Story = {
  render: () => (
    <div className="flex flex-col">
      <LogLine timestamp="14:32:01" level="INFO" source="api" message="Job 8f2c créé" />
      <LogLine timestamp="14:32:02" level="DEBUG" source="engine" message="robots.txt analysé (allow)" />
      <LogLine
        timestamp="14:32:05"
        level="WARN"
        source="fetcher"
        message="Latence proxy élevée : 842 ms"
      />
      <LogLine
        timestamp="14:32:09"
        level="ERR"
        source="worker-01"
        message="Timeout après 30 s sur /blog/page-4"
      />
    </div>
  ),
};

export const Highlighted: Story = {
  args: { highlight: 'succès', message: 'Page scrapée avec succès (200)' },
};

export const WithDetails: Story = {
  args: {
    level: 'ERR',
    message: 'Unhandled error during extraction',
    details: `TimeoutError: Navigation timeout of 30000 ms exceeded
    at Frame.goto (playwright/lib/server/frames.js:112)
    at ScraperService.fetchPage (src/scraper/scraper.service.ts:204)
    at Worker.process (src/scraper/worker.ts:88)`,
  },
};
