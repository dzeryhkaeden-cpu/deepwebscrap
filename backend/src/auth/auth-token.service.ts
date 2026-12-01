import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

export interface AccessClaims {
  sub: string;
  email: string;
  role: string;
}

@Injectable()
export class AuthTokenService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  signAccess(claims: AccessClaims): string {
    return this.jwt.sign(claims, {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: '15m',
      issuer: 'deepwebscraper',
      audience: 'deepwebscraper-api',
    });
  }

  signRefresh(claims: AccessClaims): string {
    return this.jwt.sign(claims, {
      secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      expiresIn: '7d',
      issuer: 'deepwebscraper',
      audience: 'deepwebscraper-refresh',
      jwtid: crypto.randomUUID(),
    });
  }

  verifyAccess(token: string): AccessClaims {
    try {
      return this.jwt.verify<AccessClaims>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        issuer: 'deepwebscraper',
        audience: 'deepwebscraper-api',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  verifyRefresh(token: string): AccessClaims {
    try {
      return this.jwt.verify<AccessClaims>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        issuer: 'deepwebscraper',
        audience: 'deepwebscraper-refresh',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }
}
