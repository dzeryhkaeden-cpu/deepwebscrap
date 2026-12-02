import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Role, User } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { CryptoService } from '../common/crypto/crypto.service';
import type { AuthenticatedUser, RequestMetadata } from '../common/types/authenticated-user';
import { PrismaService } from '../prisma/prisma.service';
import { AccessTokenPayload, TokenPair, TokenService } from './token.service';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RegisterDto } from './dto/register.dto';
import { PasswordService } from './password.service';
import { TwoFactorService } from './two-factor.service';

export interface PublicUser {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  isActive: boolean;
  twoFactorEnabled: boolean;
  quotas: {
    maxJobs: number;
    maxConcurrentJobs: number;
    maxResultsPerJob: number;
    maxPagesPerJob: number;
  };
  lastLoginAt: Date | null;
  createdAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  tokens: TokenPair;
}

/**
 * Authentification : JWT access/refresh, sessions revocables, 2FA TOTP,
 * verrouillage anti brute-force et journalisation d'audit.
 */
@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    private readonly twoFactor: TwoFactorService,
    private readonly audit: AuditService,
    private readonly config: ConfigService,
  ) {}

  private get maxFailedAttempts(): number {
    return this.config.get<number>('security.maxFailedAttempts') ?? 5;
  }

  private get lockoutMinutes(): number {
    return this.config.get<number>('security.lockoutMinutes') ?? 15;
  }

  async register(dto: RegisterDto, meta: RequestMetadata = {}): Promise<AuthResult> {
    const existing = await this.prisma.user.findUnique({
      where: { email: dto.email },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Un compte existe deja avec cette adresse email');
    }

    const passwordHash = await this.passwords.hash(dto.password);

    let user: User;
    try {
      user = await this.prisma.user.create({
        data: {
          email: dto.email,
          passwordHash,
          name: dto.name ?? null,
          role: Role.READER,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Un compte existe deja avec cette adresse email');
      }
      throw error;
    }

    const tokens = await this.openSession(user, meta);

    await this.audit.record({
      userId: user.id,
      action: 'auth.register',
      resource: 'user',
      resourceId: user.id,
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { user: this.toPublicUser(user), tokens };
  }

  async login(dto: LoginDto, meta: RequestMetadata = {}): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });

    // Reponse volontairement generique : pas d'enumeration de comptes
    if (!user || user.deletedAt) {
      await this.audit.record({
        userId: null,
        action: 'auth.login',
        resource: 'session',
        result: 'FAILURE',
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { email: dto.email, reason: 'unknown_account' },
      });
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (!user.isActive) {
      throw new UnauthorizedException('Compte desactive');
    }

    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      await this.audit.record({
        userId: user.id,
        action: 'auth.login',
        resource: 'session',
        result: 'DENIED',
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { reason: 'account_locked' },
      });
      throw new HttpException(
        'Compte temporairement verrouille apres trop de tentatives. Reessayez plus tard.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const passwordValid = await this.passwords.verify(user.passwordHash, dto.password);
    if (!passwordValid) {
      await this.registerFailedAttempt(user, meta);
      throw new UnauthorizedException('Identifiants invalides');
    }

    if (user.twoFactorEnabled) {
      const codeValid = dto.twoFactorCode
        ? await this.twoFactor.verifyForUser(user.twoFactorSecret, dto.twoFactorCode)
        : false;

      if (!codeValid) {
        await this.registerFailedAttempt(user, meta);
        throw new UnauthorizedException('Code de double authentification invalide ou manquant');
      }
    }

    // Re-hash si les parametres Argon2 ont evolue
    let passwordHash = user.passwordHash;
    if (this.passwords.needsRehash(user.passwordHash)) {
      passwordHash = await this.passwords.hash(dto.password);
    }

    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        ...(passwordHash !== user.passwordHash ? { passwordHash } : {}),
      },
    });

    const tokens = await this.openSession(updated, meta);

    await this.audit.record({
      userId: user.id,
      action: 'auth.login',
      resource: 'session',
      result: 'SUCCESS',
      ip: meta.ip,
      userAgent: meta.userAgent,
    });

    return { user: this.toPublicUser(updated), tokens };
  }

  async refresh(refreshToken: string, meta: RequestMetadata = {}): Promise<AuthResult> {
    const payload = this.tokens.verifyRefreshToken(refreshToken);

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      include: { user: true },
    });

    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Session invalide ou expiree');
    }

    if (session.userId !== payload.sub || session.user.deletedAt || !session.user.isActive) {
      throw new UnauthorizedException('Session invalide');
    }

    const providedHash = CryptoService.hashSha256(refreshToken);
    if (!CryptoService.safeEquals(providedHash, session.refreshTokenHash)) {
      // Reutilisation d'un ancien refresh token : la session est compromise
      await this.prisma.session.update({
        where: { id: session.id },
        data: { revokedAt: new Date() },
      });
      await this.audit.record({
        userId: session.userId,
        action: 'auth.refresh',
        resource: 'session',
        resourceId: session.id,
        result: 'DENIED',
        ip: meta.ip,
        userAgent: meta.userAgent,
        metadata: { reason: 'refresh_token_reuse' },
      });
      throw new UnauthorizedException('Jeton de rafraichissement invalide');
    }

    const subject = {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
    };

    const accessToken = this.tokens.signAccessToken(subject, session.id);
    const newRefreshToken = this.tokens.signRefreshToken(subject, session.id);

    await this.prisma.session.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: CryptoService.hashSha256(newRefreshToken),
        lastUsedAt: new Date(),
        expiresAt: this.tokens.refreshExpiresAt,
      },
    });

    return {
      user: this.toPublicUser(session.user),
      tokens: {
        accessToken,
        refreshToken: newRefreshToken,
        tokenType: 'Bearer',
        expiresIn: this.tokens.accessTtlSeconds,
        refreshExpiresIn: this.tokens.refreshTtlSeconds,
      },
    };
  }

  async logout(actor: AuthenticatedUser, dto: LogoutDto = {}, meta: RequestMetadata = {}): Promise<{ revokedSessions: number }> {
    let revoked = 0;

    if (dto.all) {
      const result = await this.prisma.session.updateMany({
        where: { userId: actor.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      revoked = result.count;
    } else if (actor.sessionId) {
      const result = await this.prisma.session.updateMany({
        where: { id: actor.sessionId, userId: actor.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      revoked = result.count;
    }

    if (dto.refreshToken) {
      const payload = this.tokens.verifyRefreshToken(dto.refreshToken);
      if (payload.sub !== actor.id) {
        throw new UnauthorizedException('Jeton de rafraichissement invalide');
      }
      const result = await this.prisma.session.updateMany({
        where: { id: payload.sid, userId: actor.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      revoked += result.count;
    }

    await this.audit.record({
      userId: actor.id,
      action: 'auth.logout',
      resource: 'session',
      result: 'SUCCESS',
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { revoked, all: dto.all ?? false, viaApiKey: actor.viaApiKey ?? false },
    });

    return { revokedSessions: revoked };
  }

  /** Valide le jeton d'acces et recharge l'utilisateur (revocation immediate). */
  async validateAccessPayload(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (!payload?.sid) throw new UnauthorizedException('Jeton invalide');

    const session = await this.prisma.session.findUnique({
      where: { id: payload.sid },
      select: {
        id: true,
        revokedAt: true,
        expiresAt: true,
        userId: true,
        user: { select: { id: true, email: true, role: true, isActive: true, deletedAt: true } },
      },
    });

    if (!session || session.revokedAt || session.expiresAt.getTime() < Date.now()) {
      throw new UnauthorizedException('Session invalide ou revoquee');
    }

    if (session.userId !== payload.sub || !session.user.isActive || session.user.deletedAt) {
      throw new UnauthorizedException('Compte inactif');
    }

    return {
      id: session.user.id,
      email: session.user.email,
      role: session.user.role,
      sessionId: session.id,
    };
  }

  async me(userId: string): Promise<PublicUser> {
    const user = await this.prisma.user.findFirst({ where: { id: userId, deletedAt: null } });
    if (!user) throw new UnauthorizedException('Utilisateur introuvable');
    return this.toPublicUser(user);
  }

  toPublicUser(user: User): PublicUser {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isActive: user.isActive,
      twoFactorEnabled: user.twoFactorEnabled,
      quotas: {
        maxJobs: user.quotaMaxJobs,
        maxConcurrentJobs: user.quotaMaxConcurrentJobs,
        maxResultsPerJob: user.quotaMaxResultsPerJob,
        maxPagesPerJob: user.quotaMaxPagesPerJob,
      },
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
    };
  }

  private async registerFailedAttempt(user: User, meta: RequestMetadata): Promise<void> {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= this.maxFailedAttempts;

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: attempts,
        lockedUntil: shouldLock
          ? new Date(Date.now() + this.lockoutMinutes * 60_000)
          : user.lockedUntil,
      },
    });

    await this.audit.record({
      userId: user.id,
      action: 'auth.login',
      resource: 'session',
      result: 'FAILURE',
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { attempts, locked: shouldLock },
    });

    if (shouldLock) {
      this.logger.warn(`Compte ${user.id} verrouille apres ${attempts} tentatives echouees`);
    }
  }

  private async openSession(user: User, meta: RequestMetadata): Promise<TokenPair> {
    const sessionId = randomUUID();
    const subject = { id: user.id, email: user.email, role: user.role };
    const tokens = this.tokens.buildTokenPair(subject, sessionId);

    await this.prisma.session.create({
      data: {
        id: sessionId,
        userId: user.id,
        refreshTokenHash: CryptoService.hashSha256(tokens.refreshToken),
        expiresAt: new Date(Date.now() + this.tokens.refreshTtlSeconds * 1000),
        ip: meta.ip ?? null,
        userAgent: meta.userAgent?.slice(0, 500) ?? null,
      },
    });

    return tokens;
  }
}
