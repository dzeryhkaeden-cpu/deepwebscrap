import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { isPrivateAddress, UrlSafetyService } from './url-safety.service';

const buildService = (allowPrivateNetworks = false): UrlSafetyService =>
  new UrlSafetyService({
    get: (key: string) =>
      key === 'scraper.allowPrivateNetworks' ? allowPrivateNetworks : undefined,
  } as unknown as ConfigService);

describe('isPrivateAddress', () => {
  it.each([
    '127.0.0.1',
    '10.0.0.5',
    '172.16.3.4',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '0.0.0.0',
    '100.64.0.1',
    '224.0.0.1',
    '255.255.255.255',
    '::1',
    '::',
    'fd12:3456::1',
    'fe80::1',
    '::ffff:127.0.0.1',
  ])('bloque l adresse interne %s', (address) => {
    expect(isPrivateAddress(address)).toBe(true);
  });

  it.each(['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111'])(
    'autorise l adresse publique %s',
    (address) => {
      expect(isPrivateAddress(address)).toBe(false);
    },
  );

  it('refuse une valeur qui n est pas une IP', () => {
    expect(isPrivateAddress('example.com')).toBe(true);
  });
});

describe('UrlSafetyService (protection SSRF)', () => {
  const service = buildService();

  it('refuse les protocoles non HTTP', async () => {
    await expect(service.assertSafeUrl('ftp://example.com/file')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.assertSafeUrl('file:///etc/passwd')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuse les identifiants dans l URL', async () => {
    await expect(service.assertSafeUrl('https://user:pass@example.com')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuse localhost et les hotes internes', async () => {
    await expect(service.assertSafeUrl('http://localhost:3000')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.assertSafeUrl('http://metadata.google.internal/')).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it('refuse les adresses privees et de metadonnees cloud', async () => {
    await expect(service.assertSafeUrl('http://127.0.0.1/')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.assertSafeUrl('http://169.254.169.254/latest/meta-data')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.assertSafeUrl('http://[::1]/')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('accepte une adresse publique', async () => {
    const url = await service.assertSafeUrl('https://1.1.1.1/dns-query');
    expect(url.hostname).toBe('1.1.1.1');
  });

  it('applique la liste des domaines autorises', async () => {
    await expect(
      service.assertSafeUrl('https://evil.test/page', { allowedDomains: ['example.com'] }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const allowed = await service.assertSafeUrl('https://1.1.1.1/page', {
      allowedDomains: ['1.1.1.1'],
    });
    expect(allowed.hostname).toBe('1.1.1.1');
  });

  it('autorise les sous-domaines du domaine declare', () => {
    expect(() =>
      service.assertDomainAllowed('blog.example.com', ['example.com']),
    ).not.toThrow();
  });

  it('refuse un domaine seulement suffixe', () => {
    expect(() => service.assertDomainAllowed('notexample.com', ['example.com'])).toThrow(
      ForbiddenException,
    );
  });

  it('peut autoriser les reseaux prives explicitement', async () => {
    const permissive = buildService(true);
    const url = await permissive.assertSafeUrl('http://127.0.0.1:8080/');
    expect(url.hostname).toBe('127.0.0.1');
  });
});
