import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { AccountStatus, User } from '@prisma/client';
import * from 'argon2';
import { PrismaService } from '../prisma/prisma.service';
import { AuthTokenService } from './auth-token.service';
import { TokenHashService } from './token-hash.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tokens: AuthTokenService,
    private readonly tokenHash: TokenHashService,
  ) {}

  async register(dto: RegisterDto, ipAddress?: string, userAgent?: string) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existing) throw new ConflictException('Email is already registered');

    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
    const user = await this.prisma.user.create({
      data: {
        email: dto.email.toLowerCase(),
        passwordHash,
        displayName: dto.displayName,
        role: dto.role ?? 'READER',
      },
    });

    return this.issueSession(user, ipAddress, userAgent);
  }

  async login(dto: LoginDto, ipAddress?: string, userAgent?: string) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user || user.status !== AccountStatus.ACTIVE || user.deletedAt) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) throw new UnauthorizedException('Invalid credentials');
    return this.issueSession(user, ipAddress, userAgent);
  }

  async refresh(refreshToken: string, ipAddress?: string, userAgent?: string) {
    const claims = this.tokens.verifyRefresh(refreshToken);
    const hash = this.tokenHash.hash(refreshToken);
    const session = await this.prisma.session.findFirst({
      where: { userId: claims.sub, refreshTokenHash: hash, revokedAt: null, expiresAt: { gt: new Date() } },
      include: { user: true },
    });
    if (!session || session.user.status !== AccountStatus.ACTIVE || session.user.deletedAt) {
      throw new UnauthorizedException('Invalid session');
    }

    await this.prisma.session.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return this.issueSession(session.user, ipAddress, userAgent);
  }

  async logout(refreshToken: string): Promise<void> {
    const claims = this.tokens.verifyRefresh(refreshToken);
    await this.prisma.session.updateMany({
      where: { userId: claims.sub, refreshTokenHash: this.tokenHash.hash(refreshToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async revokeAllSessions(userId: string): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, email: true, displayName: true, role: true, status: true, createdAt: true, updatedAt: true },
    });
    if (!user) throw new UnauthorizedException('User not found');
    return user;
  }

  private async issueSession(user: User, ipAddress?: string, userAgent?: string) {
    const claims = { sub: user.id, email: user.email, role: user.role };
    const accessToken = this.tokens.signAccess(claims);
    const refreshToken = this.tokens.signRefresh(claims);
    await this.prisma.session.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.tokenHash.hash(refreshToken),
        ipAddress,
        userAgent,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
    return { accessToken, refreshToken, user: { id: user.id, email: user.email, role: user.role } };
  }
}
