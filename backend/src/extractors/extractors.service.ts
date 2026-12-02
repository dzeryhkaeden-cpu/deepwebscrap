import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Extractor, ExtractorRule, Prisma, Target } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { assertOwnership } from '../common/utils/access.util';
import { PrismaService } from '../prisma/prisma.service';
import { PageFetcherService } from '../scraper/fetching/page-fetcher.service';
import { ExtractorEngine } from '../scraper/extraction/extractor-engine';
import { toEngineRules } from '../scraper/extraction/rule-mapper';
import type {
  ExtractionRuleInput,
  ExtractorConfig,
} from '../scraper/extraction/extraction.types';
import { TargetsService } from '../targets/targets.service';
import { CreateExtractorDto } from './dto/create-extractor.dto';
import { QueryExtractorsDto } from './dto/query-extractors.dto';
import { TestExtractorDto } from './dto/test-extractor.dto';
import { UpdateExtractorDto } from './dto/update-extractor.dto';

export type ExtractorWithRules = Extractor & { rules: ExtractorRule[] };

export interface ExtractionTestResult {
  url: string;
  rendered: boolean;
  status: number;
  itemsFound: number;
  items: Array<{ data: Record<string, unknown>; warnings: string[] }>;
  diagnostics: unknown[];
  skippedItems: number;
  linksFound: number;
  nextPageUrl: string | null;
  pageTitle: string | null;
  durationMs: number;
}

@Injectable()
export class ExtractorsService {
  private readonly logger = new Logger(ExtractorsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly engine: ExtractorEngine,
    private readonly fetcher: PageFetcherService,
    private readonly targets: TargetsService,
    private readonly audit: AuditService,
  ) {}

  async create(
    actor: AuthenticatedUser,
    dto: CreateExtractorDto,
    meta: RequestMetadata = {},
  ): Promise<ExtractorWithRules> {
    this.assertUniqueFields(dto.rules.map((rule) => rule.field));

    if (dto.targetId) {
      await this.targets.getEntity(actor, dto.targetId);
    }

    const extractor = await this.prisma.extractor.create({
      data: {
        userId: actor.id,
        targetId: dto.targetId ?? null,
        name: dto.name,
        description: dto.description ?? null,
        isActive: dto.isActive ?? true,
        config: (dto.config ?? undefined) as Prisma.InputJsonValue | undefined,
        rules: {
          create: dto.rules.map((rule, index) => this.toRuleData(rule, index)),
        },
      },
      include: { rules: { orderBy: { order: 'asc' } } },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'extractor.create',
      resource: 'extractor',
      resourceId: extractor.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { name: extractor.name, rules: extractor.rules.length },
    });

    return extractor;
  }

  async list(
    actor: AuthenticatedUser,
    query: QueryExtractorsDto,
  ): Promise<PaginatedResult<ExtractorWithRules>> {
    const where: Prisma.ExtractorWhereInput = { deletedAt: null };

    if (actor.role !== 'ADMIN') where.userId = actor.id;
    if (query.targetId) where.targetId = query.targetId;
    if (typeof query.isActive === 'boolean') where.isActive = query.isActive;
    if (query.search) where.name = { contains: query.search, mode: 'insensitive' };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.extractor.findMany({
        where,
        include: { rules: { orderBy: { order: 'asc' } } },
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.extractor.count({ where }),
    ]);

    return paginated(data, total, query.page, query.limit);
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<ExtractorWithRules> {
    const extractor = await this.prisma.extractor.findFirst({
      where: { id, deletedAt: null },
      include: { rules: { orderBy: { order: 'asc' } } },
    });
    if (!extractor) throw new NotFoundException('Extracteur introuvable');
    assertOwnership(actor, extractor.userId, 'extracteur');
    return extractor;
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateExtractorDto,
    meta: RequestMetadata = {},
  ): Promise<ExtractorWithRules> {
    await this.findOne(actor, id);

    if (dto.rules) this.assertUniqueFields(dto.rules.map((rule) => rule.field));
    if (dto.targetId) await this.targets.getEntity(actor, dto.targetId);

    const data: Prisma.ExtractorUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;
    if (dto.config !== undefined) data.config = dto.config as Prisma.InputJsonValue;
    if (dto.targetId !== undefined) {
      data.target = dto.targetId ? { connect: { id: dto.targetId } } : { disconnect: true };
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.rules) {
        await tx.extractorRule.deleteMany({ where: { extractorId: id } });
        await tx.extractorRule.createMany({
          data: dto.rules.map((rule, index) => ({
            ...this.toRuleData(rule, index),
            extractorId: id,
          })),
        });
      }

      return tx.extractor.update({
        where: { id },
        data,
        include: { rules: { orderBy: { order: 'asc' } } },
      });
    });

    await this.audit.record({
      userId: actor.id,
      action: 'extractor.update',
      resource: 'extractor',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { fields: Object.keys(data), rulesReplaced: Boolean(dto.rules) },
    });

    return updated;
  }

  async remove(
    actor: AuthenticatedUser,
    id: string,
    meta: RequestMetadata = {},
  ): Promise<{ deleted: true }> {
    await this.findOne(actor, id);

    const jobs = await this.prisma.job.count({
      where: { extractorId: id, status: { in: ['QUEUED', 'RUNNING', 'PAUSED'] } },
    });
    if (jobs > 0) {
      throw new ConflictException(
        'Des jobs actifs utilisent cet extracteur : terminez-les ou annulez-les avant suppression',
      );
    }

    await this.prisma.extractor.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await this.audit.record({
      userId: actor.id,
      action: 'extractor.delete',
      resource: 'extractor',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { softDelete: true },
    });

    return { deleted: true };
  }

  /** Teste des regles sur une page (HTML fourni, URL distante, ou config sauvegardee). */
  async test(
    actor: AuthenticatedUser,
    extractorId: string | null,
    dto: TestExtractorDto,
  ): Promise<ExtractionTestResult> {
    const startedAt = Date.now();

    let stored: (ExtractorWithRules & { target: Target | null }) | null = null;
    if (extractorId) {
      stored = await this.prisma.extractor.findFirst({
        where: { id: extractorId, deletedAt: null },
        include: { rules: { orderBy: { order: 'asc' } }, target: true },
      });
      if (!stored) throw new NotFoundException('Extracteur introuvable');
      assertOwnership(actor, stored.userId, 'extracteur');
    }

    if (!dto.url && !dto.html) {
      throw new BadRequestException('Fournir une URL ou un contenu HTML a tester');
    }

    const rules: ExtractionRuleInput[] = dto.rules
      ? dto.rules.map((rule, index) => this.toRuleInputFromDto(rule, index))
      : (stored?.rules ?? []).map((rule) => this.toRuleInput(rule));

    if (rules.length === 0) {
      throw new BadRequestException('Aucune regle a tester');
    }

    const config: ExtractorConfig =
      (dto.config as ExtractorConfig | undefined) ??
      ((stored?.config as ExtractorConfig | null) ?? {});

    const url = dto.url ?? stored?.target?.url;
    if (!url && !dto.html) {
      throw new BadRequestException('Aucune URL disponible pour le test');
    }

    let html = dto.html ?? '';
    let rendered = false;
    let status = 0;
    let finalUrl = url ?? 'about:blank';

    if (!dto.html) {
      const target =
        stored?.target ?? this.buildEphemeralTarget(actor, url as string, dto.renderDynamic);
      const access = stored?.target
        ? await this.targets.getAccessConfig(stored.target.id)
        : { headers: {}, cookies: {}, authConfig: null };

      const page = await this.fetcher.fetch({
        url: url as string,
        target,
        access,
        config,
        forceDynamic: dto.renderDynamic,
      });

      html = page.html;
      rendered = page.rendered;
      status = page.status;
      finalUrl = page.finalUrl;
    }

    const result = this.engine.extract(html, finalUrl, rules, config);
    const limit = dto.limit ?? 20;

    return {
      url: finalUrl,
      rendered,
      status,
      itemsFound: result.items.length,
      items: result.items.slice(0, limit),
      diagnostics: result.diagnostics,
      skippedItems: result.skippedItems,
      linksFound: result.links.length,
      nextPageUrl: result.nextPageUrl,
      pageTitle: result.pageTitle,
      durationMs: Date.now() - startedAt,
    };
  }

  /** Regles pretes pour le moteur d'execution. */
  static toEngineRules(rules: ExtractorRule[]): ExtractionRuleInput[] {
    return toEngineRules(rules);
  }

  private toRuleInput(rule: ExtractorRule): ExtractionRuleInput {
    return {
      field: rule.field,
      type: rule.type,
      selector: rule.selector,
      scope: rule.scope,
      attribute: rule.attribute,
      regexGroup: rule.regexGroup,
      transformations: (rule.transformations as ExtractionRuleInput['transformations']) ?? null,
      validation: (rule.validation as ExtractionRuleInput['validation']) ?? null,
      isRequired: rule.isRequired,
      defaultValue: rule.defaultValue,
      isMultiple: rule.isMultiple,
      order: rule.order,
    };
  }

  private toRuleInputFromDto(
    rule: CreateExtractorDto['rules'][number],
    index: number,
  ): ExtractionRuleInput {
    return {
      field: rule.field,
      type: rule.type,
      selector: rule.selector,
      scope: rule.scope ?? null,
      attribute: rule.attribute ?? null,
      regexGroup: rule.regexGroup ?? null,
      transformations: (rule.transformations as ExtractionRuleInput['transformations']) ?? null,
      validation: (rule.validation as ExtractionRuleInput['validation']) ?? null,
      isRequired: rule.isRequired ?? false,
      defaultValue: rule.defaultValue ?? null,
      isMultiple: rule.isMultiple ?? false,
      order: rule.order ?? index,
    };
  }

  private toRuleData(
    rule: CreateExtractorDto['rules'][number],
    index: number,
  ): Omit<Prisma.ExtractorRuleCreateManyInput, 'extractorId'> {
    return {
      field: rule.field,
      type: rule.type,
      selector: rule.selector,
      scope: rule.scope ?? null,
      attribute: rule.attribute ?? null,
      regexGroup: rule.regexGroup ?? null,
      transformations: (rule.transformations ?? undefined) as Prisma.InputJsonValue | undefined,
      validation: (rule.validation ?? undefined) as Prisma.InputJsonValue | undefined,
      isRequired: rule.isRequired ?? false,
      defaultValue: rule.defaultValue ?? null,
      isMultiple: rule.isMultiple ?? false,
      order: rule.order ?? index,
    };
  }

  private assertUniqueFields(fields: string[]): void {
    const unique = new Set(fields);
    if (unique.size !== fields.length) {
      throw new BadRequestException('Chaque champ doit etre unique dans un extracteur');
    }
  }

  private buildEphemeralTarget(
    actor: AuthenticatedUser,
    url: string,
    forceDynamic?: boolean,
  ): Target {
    const hostname = new URL(url).hostname.toLowerCase();
    const now = new Date();

    return {
      id: '00000000-0000-0000-0000-000000000000',
      userId: actor.id,
      name: 'Test ad hoc',
      url,
      type: forceDynamic ? 'DYNAMIC' : 'STATIC',
      description: null,
      allowedDomains: [hostname],
      maxDepth: 1,
      maxPages: 1,
      requestDelayMs: 0,
      respectRobotsTxt: true,
      requiresAuth: false,
      authConfig: null,
      cookies: null,
      headers: null,
      isActive: true,
      lastCheckedAt: null,
      lastCheckStatus: null,
      lastCheckError: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
  }
}
