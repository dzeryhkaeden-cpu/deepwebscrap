import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { parseDurationToSeconds } from '../common/utils/duration.util';

export interface AccessTokenPayload {
  sub: string;
  email: string;
  role: Role;
  sid: string;
  type: 'access';
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  sub: string;
  sid: string;
  type: 'refresh';
  /** Identifiant unique du jeton : garantit un refresh token different a chaque rotation. */
  jti?: string;
  iat?: number;
  exp?: number;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
  refreshExpiresIn: number;
}

export interface TokenSubject {
  id: string;
  email: string;
  role: Role;
}

/** Emission et verification des jetons JWT (access + refresh). */
@Injectable()
export class TokenService {
  private readonly accessSecret: string;
  private readonly refreshSecret: string;
  private readonly issuer: string;
  private readonly audience: string;
  readonly accessTtlSeconds: number;
  readonly refreshTtlSeconds: number;

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {
    this.accessSecret = this.config.getOrThrow<string>('jwt.accessSecret');
    this.refreshSecret = this.config.getOrThrow<string>('jwt.refreshSecret');
    this.issuer = this.config.get<string>('jwt.issuer') ?? 'deepwebscraper';
    this.audience = this.config.get<string>('jwt.audience') ?? 'deepwebscraper-api';
    this.accessTtlSeconds = parseDurationToSeconds(this.config.get<string>('jwt.accessTtl') ?? '15m');
    this.refreshTtlSeconds = parseDurationToSeconds(
      this.config.get<string>('jwt.refreshTtl') ?? '7d',
    );
  }

  get refreshExpiresAt(): Date {
    return new Date(Date.now() + this.refreshTtlSeconds * 1000);
  }

  signAccessToken(subject: TokenSubject, sessionId: string): string {
    const payload: Omit<AccessTokenPayload, 'iat' | 'exp'> = {
      sub: subject.id,
      email: subject.email,
      role: subject.role,
      sid: sessionId,
      type: 'access',
    };
    return this.jwt.sign(payload, {
      secret: this.accessSecret,
      expiresIn: this.accessTtlSeconds,
      issuer: this.issuer,
      audience: this.audience,
    });
  }

  signRefreshToken(subject: TokenSubject, sessionId: string): string {
    const payload: Omit<RefreshTokenPayload, 'iat' | 'exp'> = {
      sub: subject.id,
      sid: sessionId,
      type: 'refresh',
    };
    return this.jwt.sign(payload, {
      secret: this.refreshSecret,
      expiresIn: this.refreshTtlSeconds,
      issuer: this.issuer,
      audience: this.audience,
      jwtid: randomUUID(),
    });
  }

  buildTokenPair(subject: TokenSubject, sessionId: string): TokenPair {
    return {
      accessToken: this.signAccessToken(subject, sessionId),
      refreshToken: this.signRefreshToken(subject, sessionId),
      tokenType: 'Bearer',
      expiresIn: this.accessTtlSeconds,
      refreshExpiresIn: this.refreshTtlSeconds,
    };
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    try {
      const payload = this.jwt.verify<AccessTokenPayload>(token, {
        secret: this.accessSecret,
        issuer: this.issuer,
        audience: this.audience,
      });
      if (payload.type !== 'access') {
        throw new UnauthorizedException('Type de jeton invalide');
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Jeton d acces invalide ou expire');
    }
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    try {
      const payload = this.jwt.verify<RefreshTokenPayload>(token, {
        secret: this.refreshSecret,
        issuer: this.issuer,
        audience: this.audience,
      });
      if (payload.type !== 'refresh') {
        throw new UnauthorizedException('Type de jeton invalide');
      }
      return payload;
    } catch {
      throw new UnauthorizedException('Jeton de rafraichissement invalide ou expire');
    }
  }
}
