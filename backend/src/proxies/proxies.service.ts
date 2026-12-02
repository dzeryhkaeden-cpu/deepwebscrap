import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Proxy, ProxyStatus, Prisma } from '@prisma/client';
import { connect as netConnect } from 'node:net';
import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import type { ProxyConnection } from '../common/types/proxy';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import { CreateProxyDto } from './dto/create-proxy.dto';
import { QueryProxiesDto } from './dto/query-proxies.dto';

export interface ProxyHealthResult {
  id: string;
  label: string;
  host: string;
  port: number;
  protocol: string;
  reachable: boolean;
  latencyMs: number | null;
  status: ProxyStatus;
  error?: string;
  checkedAt: string;
}

/**
 * Gestion des proxys autorises (declaration, disponibilite, latence).
 * Aucune rotation automatique : un proxy est choisi explicitement par job.
 */
@Injectable()
export class ProxiesService {
  private readonly logger = new Logger(ProxiesService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
  ) {}

  async create(
    actor: AuthenticatedUser,
    dto: CreateProxyDto,
    meta: RequestMetadata = {},
  ): Promise<Proxy> {
    const proxy = await this.prisma.proxy.create({
      data: {
        userId: actor.role === 'ADMIN' ? null : actor.id,
        label: dto.label,
        host: dto.host.toLowerCase(),
        port: dto.port,
        protocol: dto.protocol ?? 'HTTP',
        username: dto.username ?? null,
        passwordEnc: dto.password ? this.crypto.encrypt(dto.password) : null,
        isActive: dto.isActive ?? true,
      },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'proxy.create',
      resource: 'proxy',
      resourceId: proxy.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { host: proxy.host, port: proxy.port, protocol: proxy.protocol },
    });

    return proxy;
  }

  async list(actor: AuthenticatedUser, query: QueryProxiesDto): Promise<PaginatedResult<Proxy>> {
    const where: Prisma.ProxyWhereInput = { deletedAt: null };

    if (actor.role !== 'ADMIN') {
      where.OR = [{ userId: actor.id }, { userId: null }];
    }
    if (query.status) where.status = query.status;
    if (typeof query.isActive === 'boolean') where.isActive = query.isActive;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.proxy.findMany({
        where,
        orderBy: [{ status: 'asc' }, { latencyMs: 'asc' }],
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.proxy.count({ where }),
    ]);

    return paginated(data, total, query.page, query.limit);
  }

  /** Verifie la disponibilite de chaque proxy visible et met a jour son etat. */
  async checkHealth(actor: AuthenticatedUser): Promise<ProxyHealthResult[]> {
    const where: Prisma.ProxyWhereInput = { deletedAt: null, isActive: true };
    if (actor.role !== 'ADMIN') {
      where.OR = [{ userId: actor.id }, { userId: null }];
    }

    const proxies = await this.prisma.proxy.findMany({ where, take: 100 });
    const results: ProxyHealthResult[] = [];

    for (const proxy of proxies) {
      const check = await this.tcpCheck(proxy.host, proxy.port);
      const status = check.reachable ? ProxyStatus.HEALTHY : ProxyStatus.UNHEALTHY;

      await this.prisma.proxy.update({
        where: { id: proxy.id },
        data: {
          status,
          latencyMs: check.reachable ? check.latencyMs : null,
          lastCheckedAt: new Date(),
          lastError: check.error ?? null,
        },
      });

      results.push({
        id: proxy.id,
        label: proxy.label,
        host: proxy.host,
        port: proxy.port,
        protocol: proxy.protocol,
        reachable: check.reachable,
        latencyMs: check.reachable ? check.latencyMs : null,
        status,
        error: check.error,
        checkedAt: new Date().toISOString(),
      });
    }

    await this.audit.record({
      userId: actor.id,
      action: 'proxy.health_check',
      resource: 'proxy',
      metadata: { checked: results.length, healthy: results.filter((r) => r.reachable).length },
    });

    return results.sort((a, b) => (a.latencyMs ?? 99999) - (b.latencyMs ?? 99999));
  }

  async remove(
    actor: AuthenticatedUser,
    id: string,
    meta: RequestMetadata = {},
  ): Promise<{ deleted: true }> {
    const proxy = await this.getEntity(actor, id);
    await this.prisma.proxy.update({
      where: { id: proxy.id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'proxy.delete',
      resource: 'proxy',
      resourceId: proxy.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { deleted: true };
  }

  /** Configuration de connexion dechiffree pour Playwright. */
  async getConnection(proxyId: string): Promise<ProxyConnection | null> {
    const proxy = await this.prisma.proxy.findFirst({
      where: { id: proxyId, deletedAt: null, isActive: true },
    });
    if (!proxy) return null;

    const scheme =
      proxy.protocol === 'SOCKS5' ? 'socks5' : proxy.protocol === 'HTTPS' ? 'https' : 'http';

    return {
      server: `${scheme}://${proxy.host}:${proxy.port}`,
      ...(proxy.username ? { username: proxy.username } : {}),
      ...(proxy.passwordEnc ? { password: this.crypto.decrypt(proxy.passwordEnc) } : {}),
    };
  }

  private async getEntity(actor: AuthenticatedUser, id: string): Promise<Proxy> {
    const proxy = await this.prisma.proxy.findFirst({ where: { id, deletedAt: null } });
    if (!proxy) throw new NotFoundException('Proxy introuvable');
    if (actor.role !== 'ADMIN' && proxy.userId && proxy.userId !== actor.id) {
      throw new NotFoundException('Proxy introuvable');
    }
    return proxy;
  }

  /** Test de disponibilite TCP avec mesure de latence. */
  private tcpCheck(
    host: string,
    port: number,
    timeoutMs = 5000,
  ): Promise<{ reachable: boolean; latencyMs: number; error?: string }> {
    return new Promise((resolve) => {
      const startedAt = Date.now();
      let settled = false;

      const finish = (reachable: boolean, error?: string) => {
        if (settled) return;
        settled = true;
        socket.destroy();
        resolve({ reachable, latencyMs: Date.now() - startedAt, error });
      };

      const socket = netConnect({ host, port });
      socket.setTimeout(timeoutMs);
      socket.once('connect', () => finish(true));
      socket.once('timeout', () => finish(false, 'Delai de connexion depasse'));
      socket.once('error', (error) => finish(false, error.message));
    });
  }
}
