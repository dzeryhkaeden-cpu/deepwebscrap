import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProxyBadge, latencyClass } from './ProxyBadge';

describe('ProxyBadge', () => {
  it('affiche le protocole, le pays et la latence', () => {
    render(<ProxyBadge protocol="SOCKS5" status="online" latencyMs={120} country="DE" />);
    expect(screen.getByText('SOCKS5')).toBeInTheDocument();
    expect(screen.getByText('DE')).toBeInTheDocument();
    expect(screen.getByText('120 ms')).toBeInTheDocument();
  });

  it('colore la latence selon les seuils', () => {
    const { rerender } = render(<ProxyBadge protocol="HTTP" status="online" latencyMs={199} />);
    expect(screen.getByText('199 ms')).toHaveClass('text-matrix');

    rerender(<ProxyBadge protocol="HTTP" status="online" latencyMs={200} />);
    expect(screen.getByText('200 ms')).toHaveClass('text-amber');

    rerender(<ProxyBadge protocol="HTTP" status="online" latencyMs={800} />);
    expect(screen.getByText('800 ms')).toHaveClass('text-danger');
  });

  it('expose la santé via une pastille nommée', () => {
    render(<ProxyBadge protocol="TOR" status="warning" latencyMs={400} />);
    expect(screen.getByRole('img', { name: 'Proxy TOR dégradé' })).toBeInTheDocument();
  });

  it('construit une infobulle native complète', () => {
    render(
      <ProxyBadge
        protocol="HTTP"
        status="online"
        latencyMs={84}
        country="DE"
        host="proxy-de-01"
      />,
    );
    expect(screen.getByTitle(/Proxy HTTP/)).toHaveAttribute(
      'title',
      'Proxy HTTP · sain · proxy-de-01 · DE · 84 ms',
    );
  });

  it('exporte la règle de seuil', () => {
    expect(latencyClass(10)).toBe('text-matrix');
    expect(latencyClass(500)).toBe('text-amber');
    expect(latencyClass(900)).toBe('text-danger');
  });
});
