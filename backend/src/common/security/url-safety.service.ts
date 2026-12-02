import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';

export interface UrlSafetyOptions {
  /** Domaines autorises (le hostname doit correspondre). */
  allowedDomains?: string[];
  /** Autorise les reseaux prives (desactive par defaut, jamais en production). */
  allowPrivateNetworks?: boolean;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'ip6-localhost',
  'ip6-loopback',
  'metadata',
  'metadata.google.internal',
  'instance-data',
  'host.docker.internal',
  'gateway.docker.internal',
  'kubernetes.default',
  'kubernetes.default.svc',
]);

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.localdomain', '.home.arpa'];

const parseIpv4 = (ip: string): number[] | null => {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  const octets: number[] = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    octets.push(value);
  }
  return octets;
};

const isPrivateIpv4 = (octets: number[]): boolean => {
  const [a, b] = octets;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // loopback
  if (a === 169 && b === 254) return true; // link-local + metadata cloud
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 192 && b === 0 && octets[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 0 && octets[2] === 2) return true; // TEST-NET-1
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a === 198 && b === 51 && octets[2] === 100) return true; // TEST-NET-2
  if (a === 203 && b === 0 && octets[2] === 113) return true; // TEST-NET-3
  if (a >= 224) return true; // multicast + reserve + broadcast
  return false;
};

/**
 * Determine si une adresse IP (v4 ou v6) appartient a une plage privee,
 * reservee, loopback ou de metadonnees cloud.
 */
export function isPrivateAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) {
    const octets = parseIpv4(ip);
    return octets ? isPrivateIpv4(octets) : true;
  }

  if (family === 6) {
    const normalized = ip.toLowerCase().split('%')[0];

    // IPv4 mappee (::ffff:127.0.0.1)
    const mapped = normalized.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
    if (mapped) {
      const octets = parseIpv4(mapped[1]);
      return octets ? isPrivateIpv4(octets) : true;
    }

    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA
    if (/^fe[89ab]/.test(normalized)) return true; // link-local
    if (normalized.startsWith('ff')) return true; // multicast
    if (normalized.startsWith('64:ff9b::')) return true; // NAT64
    if (normalized.startsWith('2001:db8')) return true; // documentation
    return false;
  }

  // Ni IPv4 ni IPv6 : refuse par precaution
  return true;
}

@Injectable()
export class UrlSafetyService {
  private readonly logger = new Logger(UrlSafetyService.name);

  constructor(private readonly config: ConfigService) {}

  private get allowPrivateNetworks(): boolean {
    return this.config.get<boolean>('scraper.allowPrivateNetworks') ?? false;
  }

  /**
   * Valide une URL utilisateur et bloque toute cible interne (protection SSRF).
   * @throws BadRequestException si l'URL est invalide ou interdite.
   */
  async assertSafeUrl(
    rawUrl: string,
    options: UrlSafetyOptions = {},
  ): Promise<URL> {
    const url = this.parseHttpUrl(rawUrl);
    const allowPrivate = options.allowPrivateNetworks ?? this.allowPrivateNetworks;

    const rawHostname = url.hostname.toLowerCase().replace(/\.$/, '');
    // URL conserve les crochets des adresses IPv6 litterales ([::1])
    const hostname =
      rawHostname.startsWith('[') && rawHostname.endsWith(']')
        ? rawHostname.slice(1, -1)
        : rawHostname;

    if (BLOCKED_HOSTNAMES.has(hostname) || BLOCKED_SUFFIXES.some((s) => hostname.endsWith(s))) {
      throw new BadRequestException(`Hote interdit : ${hostname}`);
    }

    if (options.allowedDomains && options.allowedDomains.length > 0) {
      this.assertDomainAllowed(hostname, options.allowedDomains);
    }

    if (isIP(hostname) !== 0) {
      if (!allowPrivate && isPrivateAddress(hostname)) {
        throw new ForbiddenException('Adresse IP interne ou reservee bloquee (protection SSRF)');
      }
      return url;
    }

    if (!allowPrivate) {
      let addresses: Array<{ address: string }>;
      try {
        addresses = await lookup(hostname, { all: true, verbatim: true });
      } catch {
        throw new BadRequestException(`Resolution DNS impossible pour ${hostname}`);
      }

      if (addresses.length === 0) {
        throw new BadRequestException(`Resolution DNS vide pour ${hostname}`);
      }

      for (const { address } of addresses) {
        if (isPrivateAddress(address)) {
          this.logger.warn(`SSRF bloque : ${hostname} resout vers ${address}`);
          throw new ForbiddenException(
            'La cible resout vers une adresse interne ou reservee (protection SSRF)',
          );
        }
      }
    }

    return url;
  }

  /** Parse strict : http/https uniquement, sans identifiants dans l'URL. */
  parseHttpUrl(rawUrl: string): URL {
    if (typeof rawUrl !== 'string' || rawUrl.trim().length === 0) {
      throw new BadRequestException('URL requise');
    }

    let url: URL;
    try {
      url = new URL(rawUrl.trim());
    } catch {
      throw new BadRequestException('URL invalide');
    }

    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new BadRequestException('Seuls les protocoles http et https sont autorises');
    }

    if (url.username || url.password) {
      throw new BadRequestException("Les identifiants dans l'URL ne sont pas autorises");
    }

    if (url.hostname.length === 0) {
      throw new BadRequestException('URL sans hote');
    }

    return url;
  }

  /** Verifie que le hostname appartient aux domaines autorises. */
  assertDomainAllowed(hostname: string, allowedDomains: string[]): void {
    const normalized = hostname.toLowerCase().replace(/\.$/, '');
    const domains = allowedDomains
      .map((domain) => domain.trim().toLowerCase().replace(/^\./, '').replace(/^\*\./, ''))
      .filter((domain) => domain.length > 0);

    if (domains.length === 0) {
      throw new ForbiddenException('Aucun domaine autorise configure pour cette cible');
    }

    const allowed = domains.some(
      (domain) => normalized === domain || normalized.endsWith(`.${domain}`),
    );

    if (!allowed) {
      throw new ForbiddenException(`Domaine non autorise : ${hostname}`);
    }
  }

  /** Construit l'ensemble des domaines autorises par defaut depuis une URL. */
  static deriveAllowedDomains(url: URL): string[] {
    return [url.hostname.toLowerCase()];
  }

  /** Verification synchrone d'un literal IP, utilisee par l'interception Playwright. */
  assertPublicLiteral(hostname: string, allowPrivate = false): void {
    if (isIP(hostname) === 0) return;
    if (allowPrivate) return;
    if (isPrivateAddress(hostname)) {
      throw new ForbiddenException(`Adresse interne bloquee : ${hostname}`);
    }
  }
}
