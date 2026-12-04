import type { Meta, StoryObj } from '@storybook/react';
import { PROXY_PROTOCOLS, ProxyBadge } from './ProxyBadge';

const meta = {
  title: 'Molecules/ProxyBadge',
  component: ProxyBadge,
  tags: ['autodocs'],
  args: {
    protocol: 'HTTP',
    status: 'online',
    latencyMs: 120,
    country: 'DE',
    host: 'proxy-de-01.deepweb',
  },
  argTypes: {
    protocol: { control: 'inline-radio', options: PROXY_PROTOCOLS },
    status: { control: 'inline-radio', options: ['online', 'offline', 'busy', 'warning', 'error'] },
    latencyMs: { control: { type: 'number', min: 0, max: 3000, step: 10 } },
    country: { control: 'text' },
    host: { control: 'text' },
  },
} satisfies Meta<typeof ProxyBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Fast: Story = { args: { latencyMs: 84 } };

export const Slow: Story = { args: { latencyMs: 640, status: 'warning' } };

export const Critical: Story = {
  args: { latencyMs: 1420, status: 'error', protocol: 'SOCKS5', country: 'RU' },
};

export const Tor: Story = {
  args: { protocol: 'TOR', latencyMs: 980, country: 'NL', host: 'tor-exit-04' },
};

export const Offline: Story = { args: { status: 'offline', latencyMs: undefined, country: undefined } };

export const List: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-2">
      <ProxyBadge protocol="HTTP" status="online" latencyMs={84} country="DE" host="proxy-de-01" />
      <ProxyBadge protocol="SOCKS5" status="warning" latencyMs={640} country="FR" host="proxy-fr-02" />
      <ProxyBadge protocol="TOR" status="busy" latencyMs={980} country="NL" host="tor-exit-04" />
      <ProxyBadge protocol="HTTP" status="error" latencyMs={1420} country="RU" host="proxy-ru-02" />
      <ProxyBadge protocol="SOCKS5" status="offline" host="proxy-us-03" />
    </div>
  ),
};
