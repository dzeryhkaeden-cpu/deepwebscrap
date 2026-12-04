import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AlertFeed, formatRelativeTime, type AlertItem } from './AlertFeed';

const now = Date.UTC(2026, 11, 4, 12, 0, 0);
const alerts: AlertItem[] = [
  {
    id: 'a1',
    severity: 'critical',
    message: 'SSRF bloqué : résolution vers 127.0.0.1',
    timestamp: new Date(now - 30_000).toISOString(),
    source: 'guard',
  },
  {
    id: 'a2',
    severity: 'warning',
    message: 'proxy socks5-fr-02 dégradé',
    timestamp: new Date(now - 5 * 60_000).toISOString(),
    source: 'proxy-pool',
  },
  {
    id: 'a3',
    severity: 'info',
    message: 'nouveau circuit Tor',
    timestamp: new Date(now - 2 * 60 * 60_000).toISOString(),
    acknowledged: true,
  },
];

describe('AlertFeed', () => {
  it('liste les alertes avec leur sévérité et le temps relatif', () => {
    render(<AlertFeed alerts={alerts} now={now} />);

    expect(screen.getByText('SSRF bloqué : résolution vers 127.0.0.1')).toBeInTheDocument();
    expect(screen.getByText('il y a 30 s')).toBeInTheDocument();
    expect(screen.getByText('il y a 5 min')).toBeInTheDocument();
    expect(screen.getByText('il y a 2 h')).toBeInTheDocument();
    expect(screen.getByText('(2 non acquittées)')).toBeInTheDocument();
  });

  it('filtre par sévérité', async () => {
    const user = userEvent.setup();
    render(<AlertFeed alerts={alerts} now={now} />);

    await user.click(screen.getByRole('button', { name: /critique/ }));

    expect(screen.getByText('SSRF bloqué : résolution vers 127.0.0.1')).toBeInTheDocument();
    expect(screen.queryByText('proxy socks5-fr-02 dégradé')).toBeNull();
    expect(screen.getByRole('button', { name: /critique/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  it('acquitte une alerte', async () => {
    const user = userEvent.setup();
    const onAcknowledge = vi.fn();
    render(<AlertFeed alerts={alerts} now={now} onAcknowledge={onAcknowledge} />);

    await user.click(screen.getByRole('button', { name: 'Acquitter l’alerte a1' }));
    expect(onAcknowledge).toHaveBeenCalledWith('a1');
  });

  it('acquitte tout et désactive le bouton quand tout est traité', async () => {
    const user = userEvent.setup();
    const onAcknowledgeAll = vi.fn();
    const { rerender } = render(
      <AlertFeed alerts={alerts} now={now} onAcknowledgeAll={onAcknowledgeAll} />,
    );

    await user.click(screen.getByRole('button', { name: /tout acquitter/ }));
    expect(onAcknowledgeAll).toHaveBeenCalledTimes(1);

    rerender(
      <AlertFeed
        alerts={alerts.map((alert) => ({ ...alert, acknowledged: true }))}
        now={now}
        onAcknowledgeAll={onAcknowledgeAll}
      />,
    );
    expect(screen.getByRole('button', { name: /tout acquitter/ })).toBeDisabled();
    expect(screen.getAllByText('acquittée')).toHaveLength(3);
  });

  it('affiche l’état vide', () => {
    render(<AlertFeed alerts={[]} />);
    expect(screen.getByText('no alerts')).toBeInTheDocument();
  });

  it('formate les horodatages relatifs', () => {
    expect(formatRelativeTime(new Date(now - 1000).toISOString(), now)).toBe("à l'instant");
    expect(formatRelativeTime(new Date(now - 20_000).toISOString(), now)).toBe('il y a 20 s');
    expect(formatRelativeTime(new Date(now - 45 * 60_000).toISOString(), now)).toBe('il y a 45 min');
    expect(formatRelativeTime(new Date(now - 26 * 3_600_000).toISOString(), now)).toBe('il y a 1 j');
    expect(formatRelativeTime('invalide', now)).toBe('—');
  });
});
