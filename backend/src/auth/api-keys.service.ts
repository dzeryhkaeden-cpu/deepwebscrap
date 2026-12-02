import { Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ApiKey, Role } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import { CryptoService } from '../common/crypto/crypto.service';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';

const KEY_PATTERN = /^dws_([0-9a-f]{12})_([A-Za-z0-9_-]{20,})$/;

export interface ApiKeyCreationResult {
  id: string;
  name: string;
  prefix: string;
  /** Cle complete : affichee une seule fois, jamais stockee en clair. */
  apiKey: string;
  expiresAt: Date | null;
  createdAt: Date;
}

/**
 * Cles API personnelles.
 * Format : dws_<prefix>_<secret>. Seul le hash SHA-256 du secret est stocke.
 */
@Injectable()
export class ApiKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
  ) {}

  async create(
    userId: string,
    dto: { name: string; expiresAt?: Date },
  ): Promise<ApiKeyCreationResult> {
    const prefix = randomBytes(6).toString('hex'); // 12 caracteres
    const secret = randomBytes(32).toString('base64url');

    const record = await this.prisma.apiKey.create({
      data: {
        userId,
        name: dto.name,
        keyPrefix: prefix,
        keyHash: CryptoService.hashSha256(secret),
        expiresAt: dto.expiresAt ?? null,
      },
    });

    return {
      id: record.id,
      name: record.name,
      prefix: record.keyPrefix,
      apiKey: `dws_${prefix}_${secret}`,
      expiresAt: record.expiresAt,
      createdAt: record.createdAt,
    };
  }

  async list(userId: string): Promise<Array<Pick<ApiKey, 'id' | 'name' | 'keyPrefix' | 'lastUsedAt' | 'expiresAt' | 'revokedAt' | 'createdAt'>>> {
    return this.prisma.apiKey.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        lastUsedAt: true,
        expiresAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revoke(userId: string, keyId: string): Promise<{ revoked: true }> {
    const key = await this.prisma.apiKey.findFirst({ where: { id: keyId, userId } });
    if (!key) throw new NotFoundException('Cle API introuvable');

    await this.prisma.apiKey.update({
      where: { id: keyId },
      data: { revokedAt: key.revokedAt ?? new Date() },
    });

    return { revoked: true };
  }

  /** Authentifie une cle API brute (en-tete X-API-Key). */
  async authenticate(rawKey: string): Promise<AuthenticatedUser> {
    const match = KEY_PATTERN.exec(rawKey.trim());
    if (!match) {
      throw new UnauthorizedException('Cle API invalide');
    }

    const [, prefix, secret] = match;
    const record = await this.prisma.apiKey.findUnique({
      where: { keyPrefix: prefix },
      include: {
        user: { select: { id: true, email: true, role: true, isActive: true, deletedAt: true } },
      },
    });

    if (!record) throw new UnauthorizedException('Cle API invalide');

    const providedHash = CryptoService.hashSha256(secret);
    if (!CryptoService.safeEquals(providedHash, record.keyHash)) {
      throw new UnauthorizedException('Cle API invalide');
    }

    if (record.revokedAt) throw new UnauthorizedException('Cle API revoquee');
    if (record.expiresAt && record.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Cle API expiree');
    }
    if (!record.user.isActive || record.user.deletedAt) {
      throw new UnauthorizedException('Compte desactive');
    }

    // Mise a jour non bloquante de la derniere utilisation
    void this.prisma.apiKey
      .update({ where: { id: record.id }, data: { lastUsedAt: new Date() } })
      .catch(() => undefined);

    return {
      id: record.user.id,
      email: record.user.email,
      role: record.user.role as Role,
      viaApiKey: true,
    };
  }
}
