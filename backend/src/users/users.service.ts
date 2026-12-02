import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { AuditService } from '../audit/audit.service';
import { ApiKeysService } from '../auth/api-keys.service';
import { PasswordService } from '../auth/password.service';
import { CreateApiKeyDto } from '../auth/dto/api-key.dto';
import { paginated, PaginatedResult } from '../common/dto/pagination.dto';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const USER_SELECT = {
  id: true,
  email: true,
  name: true,
  role: true,
  isActive: true,
  twoFactorEnabled: true,
  quotaMaxJobs: true,
  quotaMaxConcurrentJobs: true,
  quotaMaxResultsPerJob: true,
  quotaMaxPagesPerJob: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
} satisfies Prisma.UserSelect;

export type UserView = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly apiKeys: ApiKeysService,
    private readonly audit: AuditService,
  ) {}

  async list(query: QueryUsersDto): Promise<PaginatedResult<UserView>> {
    const where: Prisma.UserWhereInput = { deletedAt: null };

    if (query.role) where.role = query.role;
    if (typeof query.isActive === 'boolean') where.isActive = query.isActive;
    if (query.search) {
      where.OR = [
        { email: { contains: query.search, mode: 'insensitive' } },
        { name: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { createdAt: 'desc' },
        skip: query.skip,
        take: query.take,
      }),
      this.prisma.user.count({ where }),
    ]);

    return paginated(data, total, query.page, query.limit);
  }

  async findOne(actor: AuthenticatedUser, id: string): Promise<UserView> {
    this.assertSelfOrAdmin(actor, id);

    const user = await this.prisma.user.findFirst({ where: { id, deletedAt: null }, select: USER_SELECT });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    return user;
  }

  async create(actor: AuthenticatedUser, dto: CreateUserDto, meta: RequestMetadata = {}): Promise<UserView> {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email }, select: { id: true } });
    if (exists) throw new ConflictException('Un compte existe deja avec cette adresse email');

    const passwordHash = await this.passwords.hash(dto.password);

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        name: dto.name ?? null,
        role: dto.role ?? Role.READER,
        ...(dto.quotaMaxJobs !== undefined ? { quotaMaxJobs: dto.quotaMaxJobs } : {}),
        ...(dto.quotaMaxConcurrentJobs !== undefined
          ? { quotaMaxConcurrentJobs: dto.quotaMaxConcurrentJobs }
          : {}),
        ...(dto.quotaMaxResultsPerJob !== undefined
          ? { quotaMaxResultsPerJob: dto.quotaMaxResultsPerJob }
          : {}),
        ...(dto.quotaMaxPagesPerJob !== undefined
          ? { quotaMaxPagesPerJob: dto.quotaMaxPagesPerJob }
          : {}),
      },
      select: USER_SELECT,
    });

    await this.audit.record({
      userId: actor.id,
      action: 'user.create',
      resource: 'user',
      resourceId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { email: user.email, role: user.role },
    });

    return user;
  }

  async update(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateUserDto,
    meta: RequestMetadata = {},
  ): Promise<UserView> {
    const isAdmin = actor.role === Role.ADMIN;
    const isSelf = actor.id === id;

    if (!isAdmin && !isSelf) {
      throw new ForbiddenException('Vous ne pouvez modifier que votre propre profil');
    }

    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, passwordHash: true, isActive: true },
    });
    if (!target) throw new NotFoundException('Utilisateur introuvable');

    const adminOnlyFields: Array<keyof UpdateUserDto> = [
      'email',
      'role',
      'isActive',
      'quotaMaxJobs',
      'quotaMaxConcurrentJobs',
      'quotaMaxResultsPerJob',
      'quotaMaxPagesPerJob',
    ];

    if (!isAdmin) {
      const attempted = adminOnlyFields.filter((field) => dto[field] !== undefined);
      if (attempted.length > 0) {
        throw new ForbiddenException(
          `Champs reserves aux administrateurs : ${attempted.join(', ')}`,
        );
      }
    }

    const data: Prisma.UserUpdateInput = {};
    let revokeSessions = false;

    if (dto.name !== undefined) data.name = dto.name;
    if (dto.email !== undefined) data.email = dto.email;

    if (dto.password !== undefined) {
      if (isSelf && !isAdmin) {
        if (!dto.currentPassword) {
          throw new UnauthorizedException('Mot de passe actuel requis');
        }
        const valid = await this.passwords.verify(target.passwordHash, dto.currentPassword);
        if (!valid) throw new UnauthorizedException('Mot de passe actuel invalide');
      }
      data.passwordHash = await this.passwords.hash(dto.password);
      revokeSessions = true;
    }

    if (dto.role !== undefined && dto.role !== undefined) {
      data.role = dto.role;
      revokeSessions = true;
    }

    if (dto.isActive !== undefined) {
      if (isSelf && dto.isActive === false) {
        throw new ForbiddenException('Impossible de desactiver son propre compte');
      }
      data.isActive = dto.isActive;
      if (!dto.isActive) revokeSessions = true;
    }

    if (dto.quotaMaxJobs !== undefined) data.quotaMaxJobs = dto.quotaMaxJobs;
    if (dto.quotaMaxConcurrentJobs !== undefined) {
      data.quotaMaxConcurrentJobs = dto.quotaMaxConcurrentJobs;
    }
    if (dto.quotaMaxResultsPerJob !== undefined) {
      data.quotaMaxResultsPerJob = dto.quotaMaxResultsPerJob;
    }
    if (dto.quotaMaxPagesPerJob !== undefined) {
      data.quotaMaxPagesPerJob = dto.quotaMaxPagesPerJob;
    }

    if (Object.keys(data).length === 0) {
      throw new ConflictException('Aucune modification fournie');
    }

    const updated = await this.prisma.user.update({ where: { id }, data, select: USER_SELECT });

    if (revokeSessions) {
      await this.prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.audit.record({
      userId: actor.id,
      action: 'user.update',
      resource: 'user',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: {
        fields: Object.keys(data),
        self: isSelf,
        sessionsRevoked: revokeSessions,
      },
    });

    return updated;
  }

  async remove(actor: AuthenticatedUser, id: string, meta: RequestMetadata = {}): Promise<{ deleted: true }> {
    if (actor.id === id) {
      throw new ForbiddenException('Impossible de supprimer son propre compte');
    }

    const target = await this.prisma.user.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, email: true },
    });
    if (!target) throw new NotFoundException('Utilisateur introuvable');

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      }),
      this.prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.apiKey.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.audit.record({
      userId: actor.id,
      action: 'user.delete',
      resource: 'user',
      resourceId: id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { email: target.email, softDelete: true },
    });

    return { deleted: true };
  }

  listApiKeys(userId: string) {
    return this.apiKeys.list(userId);
  }

  async createApiKey(userId: string, dto: CreateApiKeyDto, meta: RequestMetadata = {}) {
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      throw new ConflictException('Date d expiration invalide');
    }

    const created = await this.apiKeys.create(userId, {
      name: dto.name,
      expiresAt: expiresAt ?? undefined,
    });

    await this.audit.record({
      userId,
      action: 'apikey.create',
      resource: 'api_key',
      resourceId: created.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { name: created.name, prefix: created.prefix },
    });

    return created;
  }

  async revokeApiKey(userId: string, keyId: string, meta: RequestMetadata = {}) {
    const result = await this.apiKeys.revoke(userId, keyId);

    await this.audit.record({
      userId,
      action: 'apikey.revoke',
      resource: 'api_key',
      resourceId: keyId,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return result;
  }

  private assertSelfOrAdmin(actor: AuthenticatedUser, id: string): void {
    if (actor.role !== Role.ADMIN && actor.id !== id) {
      throw new ForbiddenException('Acces refuse a ce profil');
    }
  }
}
