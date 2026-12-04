import type { Meta, StoryObj } from '@storybook/react';
import { JobCard } from './JobCard';

const baseJob = {
  id: 'job-42',
  name: 'nv-01 · market listing',
  target: 'https://nv-01.onion/market',
  pagesPerMinute: 148,
  errors: 3,
  durationMs: 1_284_000,
  pagesScraped: 12_480,
};

const meta = {
  title: 'Organisms/JobCard',
  component: JobCard,
  tags: ['autodocs'],
  args: {
    job: { ...baseJob, status: 'running', progress: 62 },
    onStart: () => {},
    onPause: () => {},
    onStop: () => {},
    onRetry: () => {},
    onAction: () => {},
  },
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="w-[380px] p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof JobCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Queued: Story = {
  args: { job: { ...baseJob, status: 'queued', progress: 0 } },
};

export const Running: Story = {
  args: { job: { ...baseJob, status: 'running', progress: 62 } },
};

export const Paused: Story = {
  args: { job: { ...baseJob, status: 'paused', progress: 48, pagesPerMinute: 0 } },
};

export const Done: Story = {
  args: { job: { ...baseJob, status: 'done', progress: 100, errors: 0, durationMs: 5_820_000 } },
};

export const Failed: Story = {
  args: {
    job: { ...baseJob, status: 'failed', progress: 31, errors: 42, durationMs: 96_000 },
  },
};

export const Grille: Story = {
  render: () => (
    <div className="grid w-[820px] grid-cols-2 gap-3">
      <JobCard job={{ ...baseJob, id: 'a', name: 'nv-01 · market', status: 'running', progress: 62 }} />
      <JobCard job={{ ...baseJob, id: 'b', name: 'nv-07 · forum', status: 'queued', progress: 0 }} />
      <JobCard job={{ ...baseJob, id: 'c', name: 'nv-12 · paste', status: 'paused', progress: 48 }} />
      <JobCard
        job={{ ...baseJob, id: 'd', name: 'nv-03 · onion', status: 'failed', progress: 31, errors: 42 }}
      />
    </div>
  ),
};
