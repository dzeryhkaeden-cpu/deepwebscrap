import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, Target, TargetType } from '@prisma/client';
import robotsParser from 'robots-parser';
import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import { SafeHttpClient } from '../common/net/safe-http.client';
import { UrlSafetyService } from '../common/security/url-safety.service';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { assertOwnership } from '../common/utils/access.util';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTargetDto } from './dto/create-target.dto';
import { QueryTargetsDto } from './dto/query-targets.dto';
import { UpdateTargetDto } from './dto/update-target.dto';
import { VerifyTargetDto } from './dto/verify-target.dto';

export interface TargetView extends Omit<Target, 'authConfig' | 'cookies' | 'headers'> {
  authConfig: Record<string, unknown> | null;
  cookies: Record<string, string> | null;
  headers: Record<string, string> | null;
}

export interface TargetAccessConfig {
  headers: Record<string, string>;
  cookies: Record<string, string>;
  authConfig: Record<string, unknown> | null;
}

const MAX_SECRET_ENTRIES = 50;

@Injectable()
export class TargetsService {
  private readonly logger = new Logger(TargetsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly urlSafety: UrlSafetyService,
    private readonly crypto: CryptoService,
    private readonly http: SafeHttpClient,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  async create(
    actor: AuthenticatedUser,
    dto: CreateTargetDto,
    meta: RequestMetadata = {},
  ): Promise<TargetView> {
    const url = await this.urlSafety.assertSafeUrl(dto.url);
    const allowedDomains = this.normalizeDomains(dto.allowedDomains, url.hostname);
    this.urlSafety.assertDomainAllowed(url.hostname, allowedDomains);

    const target = await this.prisma.target.create({
      data: {
        userId: actor.id,
        name: dto.name,
        url: url.toString(),
        type: dto.type ?? TargetType.STATIC,
        description: dto.description ?? null,
        allowedDomains,
        maxDepth: dto.maxDepth ?? 2,
        maxPages: dto.maxPages ?? 100,
        requestDelayMs: dto.requestDelayMs ?? 1000,
        respectRobotsTxt: dto.respectRobotsTxt ?? true,
        requiresAuth: dto.requiresAuth ?? false,
        authConfig: this.encryptSecret(dto.authConfig ?? null),
        cookies: this.encryptSecret(this.normalizeHeaders(dto.cookies)),
        headers: this.encryptSecret(this.normalizeHeaders(dto.headers)),
      },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'target.create',
      resource: 'target',
      resourceId: target.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { url: target.url, type: target.type },
    });

    return this.toView(target);
  }

  async list(actor: AuthenticatedUser, query: QueryTargetsDto): Promise<PaginatedResult<TargetView>> {
    const where: Prisma.TargetWhereInput = { deletedAt: null };

    if (actor.role !== 'ADMIN') where.userId = actor.id;
    if (query.type) where.type = query.type;
    if (typeof query.isActive === 'boolean') where.isActive = query.isActive;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search, mode: 'insensitive' } },
        { url: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.target.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
        include: { _count: { select: { extractors: true, jobs: true } } },
      }),
      this.prisma.target.count({ where }),
    ]);

    return paginated(rows.map((row) => this.toView(row)), total, query.page, query.limit);
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<TargetView> {
    const target = await this.getEntity(actor, id);
    return this.toView(target);
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateTargetDto,
    meta: RequestMetadata = {},
  ): Promise<TargetView> {
    const existing = await this.getEntity(actor, id);

    const data: Prisma.TargetUpdateInput = {};

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.type !== undefined) data.type = dto.type;
    if (dto.maxDepth !== undefined) data.maxDepth = dto.maxDepth;
    if (dto.maxPages !== undefined) data.maxPages = dto.maxPages;
    if (dto.requestDelayMs !== undefined) data.requestDelayMs = dto.requestDelayMs;
    if (dto.respectRobotsTxt !== undefined) data.respectRobotsTxt = dto.respectRobotsTxt;
    if (dto.requiresAuth !== undefined) data.requiresAuth = dto.requiresAuth;

    if (dto.url !== undefined) {
      const url = await this.urlSafety.assertSafeUrl(dto.url);
      data.url = url.toString();
    }

    if (dto.allowedDomains !== undefined) {
      const currentUrl = new URL((data.url as string | undefined) ?? existing.url);
      const domains = this.normalizeDomains(dto.allowedDomains, currentUrl.hostname);
      this.urlSafety.assertDomainAllowed(currentUrl.hostname, domains);
      data.allowedDomains = domains;
    }

    if (dto.authConfig !== undefined) {
      data.authConfig = this.encryptSecret(dto.authConfig);
    }
    if (dto.cookies !== undefined) {
      data.cookies = this.encryptSecret(this.normalizeHeaders(dto.cookies));
    }
    if (dto.headers !== undefined) {
      data.headers = this.encryptSecret(this.normalizeHeaders(dto.headers));
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Aucune modification fournie');
    }

    const updated = await this.prisma.target.update({ where: { id }, data });

    await this.audit.record({
      userId: actor.id,
      action: 'target.update',
      resource: 'target',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { fields: Object.keys(data) },
    });

    return this.toView(updated);
  }

  async remove(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}): Promise<{ deleted: true }> {
    await this.getEntity(actor, id);

    await this.prisma.target.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'target.delete',
      resource: 'target',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { softDelete: true },
    });

    return { deleted: true };
  }

  /** Verifie la disponibilite de la cible et son robots.txt. */
  async verify(actor: AuthenticatedUser, id: string, dto: VerifyTargetDto = {}) {
    const target = await this.getEntity(actor, id);
    const startedAt = Date.now();

    let status = 0;
    let latencyMs = 0;
    let error: string | null = null;
    let robots: { found: boolean; crawlAllowed: boolean; sitemaps: string[] } | null = null;

    try {
      const response = await this.http.request(target.url, {
        maxBytes: 2 * 1024 * 1024,
        timeoutMs: this.config.get<number>('scraper.timeoutMs') ?? 30000,
        allowedDomains: target.allowedDomains,
      });
      status = response.status;
      latencyMs = response.latencyMs;

      if (status >= 400) {
        error = `La cible a repondu avec le statut HTTP ${status}`;
      }

      if (dto.checkRobots !== false) {
        robots = await this.checkRobots(target);
      }
    } catch (exception) {
      error = (exception as Error).message;
      latencyMs = Date.now() - startedAt;
      this.logger.warn(`Verification de ${target.url} echouee : ${error}`);
    }

    const updated = await this.prisma.target.update({
      where: { id },
      data: {
        lastCheckedAt: new Date(),
        lastCheckStatus: status || null,
        lastCheckError: error,
      },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'target.verify',
      resource: 'target',
      resourceId: id,
      result: error ? 'FAILURE' : 'SUCCESS',
      metadata: { status, latencyMs, error },
    });

    return {
      target: this.toView(updated),
      reachable: !error,
      status,
      latencyMs,
      error,
      robots,
    };
  }

  /** Configuration d'acces dechiffree, utilisee par le moteur de scraping. */
  async getAccessConfig(targetId: string): Promise<TargetAccessConfig> {
    const target = await this.prisma.target.findFirst({
      where: { id: targetId, deletedAt: null },
      select: { headers: true, cookies: true, authConfig: true },
    });
    if (!target) throw new NotFoundException('Cible introuvable');

    return {
      headers: this.crypto.decryptOptional<Record<string, string>>(target.headers) ?? {},
      cookies: this.crypto.decryptOptional<Record<string, string>>(target.cookies) ?? {},
      authConfig: this.crypto.decryptOptional<Record<string, unknown>>(target.authConfig),
    };
  }

  /** Recupere l'entite en verifiant les droits d'acces. */
  async getEntity(actor: AuthenticatedUser, id: string): Promise<Target> {
    const target = await this.prisma.target.findFirst({ where: { id, deletedAt: null } });
    if (!target) throw new NotFoundException('Cible introuvable');
    assertOwnership(actor, target.userId, 'cible');
    return target;
  }

  private async checkRobots(
    target: Target,
  ): Promise<{ found: boolean; crawlAllowed: boolean; sitemaps: string[] }> {
    const url = new URL(target.url);
    const robotsUrl = new URL('/robots.txt', url.origin).toString();
    const userAgent = this.config.get<string>('scraper.userAgent') ?? 'DeepWebScraperBot';

    try {
      const response = await this.http.request(robotsUrl, {
        maxBytes: 512 * 1024,
        timeoutMs: 10000,
        allowedDomains: target.allowedDomains,
      });

      if (response.status !== 200) {
        return { found: false, crawlAllowed: true, sitemaps: [] };
      }

      const robots = robotsParser(robotsUrl, response.body);
      const allowed = robots.isAllowed(target.url, userAgent);
      const sitemaps = robots.getSitemaps?.() ?? [];

      return {
        found: true,
        crawlAllowed: allowed !== false,
        sitemaps: Array.isArray(sitemaps) ? sitemaps.slice(0, 20) : [],
      };
    } catch {
      // robots.txt indisponible : le scraping reste autorise par defaut
      return { found: false, crawlAllowed: true, sitemaps: [] };
    }
  }

  private normalizeDomains(domains: string[] | undefined, fallbackHostname: string): string[] {
    const list = (domains && domains.length > 0 ? domains : [fallbackHostname])
      .map((domain) => domain.trim().toLowerCase().replace(/^\*\./, '').replace(/\.$/, ''))
      .filter((domain) => /^[a-z0-9.-]+(:\d+)?$/.test(domain));

    if (list.length === 0) {
      throw new BadRequestException('Domaines autorises invalides');
    }
    if (list.length > 20) {
      throw new BadRequestException('20 domaines autorises maximum');
    }
    return Array.from(new Set(list));
  }

  private normalizeHeaders(value: Record<string, string> | undefined | null): Record<string, string> | null {
    if (!value) return null;

    const entries = Object.entries(value);
    if (entries.length > MAX_SECRET_ENTRIES) {
      throw new BadRequestException(`${MAX_SECRET_ENTRIES} entetes maximum`);
    }

    const clean: Record<string, string> = {};
    for (const [key, raw] of entries) {
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(key)) {
        throw new BadRequestException(`Nom d en-tete invalide : ${key}`);
      }
      const valueString = String(raw);
      if (valueString.length > 4096 || /[\r\n]/.test(valueString)) {
        throw new BadRequestException(`Valeur d en-tete invalide pour ${key}`);
      }
      clean[key.toLowerCase()] = valueString;
    }
    return Object.keys(clean).length > 0 ? clean : null;
  }

  private encryptSecret(
    value: unknown,
  ): Prisma.InputJsonValue | typeof Prisma.DbNull {
    if (value === null || value === undefined) return Prisma.DbNull;
    return this.crypto.encryptJson(value);
  }

  private toView(target: Target & { _count?: { extractors: number; jobs: number } }): TargetView & {
    _count?: { extractors: number; jobs: number };
  } {
    return {
      ...target,
      authConfig: this.crypto.decryptOptional<Record<string, unknown>>(target.authConfig),
      cookies: this.crypto.decryptOptional<Record<string, string>>(target.cookies),
      headers: this.crypto.decryptOptional<Record<string, string>>(target.headers),
    };
  }
}
