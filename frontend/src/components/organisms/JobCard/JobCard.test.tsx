import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { JobCard, formatDuration, type JobSummary } from './JobCard';

const base: JobSummary = {
  id: 'job-1',
  name: 'nv-01 · market',
  target: 'https://nv-01.onion/market',
  status: 'running',
  progress: 62,
  pagesPerMinute: 148,
  errors: 3,
  durationMs: 1_284_000,
};

function setup(overrides: Partial<JobSummary> = {}, handlers: Record<string, () => void> = {}) {
  const job = { ...base, ...overrides };
  render(
    <JobCard
      job={job}
      onStart={handlers.start}
      onPause={handlers.pause}
      onStop={handlers.stop}
      onRetry={handlers.retry}
      onAction={handlers.action as ((id: string, jobId: string) => void) | undefined}
    />,
  );
  return job;
}

describe('JobCard', () => {
  it('affiche pause et stop pour un job en cours', () => {
    setup();
    expect(screen.getByRole('button', { name: 'pause' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'stop' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'démarrer' })).toBeNull();
  });

  it('affiche démarrer pour un job en file et reprendre pour un job en pause', () => {
    const { unmount } = render(
      <JobCard job={{ ...base, status: 'queued', progress: 0 }} />,
    );
    expect(screen.getByRole('button', { name: 'démarrer' })).toBeInTheDocument();
    unmount();

    render(<JobCard job={{ ...base, status: 'paused', progress: 40 }} />);
    expect(screen.getByRole('button', { name: 'reprendre' })).toBeInTheDocument();
  });

  it('affiche réessayer pour un échec et relancer pour un job terminé', () => {
    const { unmount } = render(<JobCard job={{ ...base, status: 'failed' }} />);
    expect(screen.getByRole('button', { name: 'réessayer' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'stop' })).toBeNull();
    unmount();

    render(<JobCard job={{ ...base, status: 'done', progress: 100 }} />);
    expect(screen.getByRole('button', { name: 'relancer' })).toBeInTheDocument();
  });

  it('expose la progression et les métriques', () => {
    setup();

    expect(screen.getByRole('progressbar', { name: 'progression' })).toHaveAttribute(
      'aria-valuenow',
      '62',
    );
    expect(screen.getByText('148')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
    expect(screen.getByText('21 min 24 s')).toBeInTheDocument();
    expect(screen.getByText('en cours')).toBeInTheDocument();
  });

  it('appelle les actions contextuelles', async () => {
    const user = userEvent.setup();
    const pause = vi.fn();
    const stop = vi.fn();
    setup({}, { pause, stop });

    await user.click(screen.getByRole('button', { name: 'pause' }));
    expect(pause).toHaveBeenCalledWith('job-1');

    await user.click(screen.getByRole('button', { name: 'stop' }));
    expect(stop).toHaveBeenCalledWith('job-1');
  });

  it('remonte les actions secondaires du menu', async () => {
    const user = userEvent.setup();
    const action = vi.fn();
    setup({}, { action });

    await user.click(
      screen.getByRole('button', { name: 'Actions secondaires pour nv-01 · market' }),
    );
    await user.click(screen.getByRole('menuitem', { name: /Exporter les résultats/ }));

    expect(action).toHaveBeenCalledWith('export', 'job-1');
  });

  it('formate les durées', () => {
    expect(formatDuration(840)).toBe('840 ms');
    expect(formatDuration(12_000)).toBe('12 s');
    expect(formatDuration(192_000)).toBe('3 min 12 s');
    expect(formatDuration(3_840_000)).toBe('1 h 04 min');
  });
});
