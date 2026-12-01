import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      issuer: 'deepwebscraper',
      audience: 'deepwebscraper-api',
      ignoreExpiration: false,
    });
  }

  validate(payload: { sub: string; email: string; role: string }) {
    if (!payload.sub || !payload.email || !payload.role) throw new UnauthorizedException('Invalid access token');
    return payload;
  }
}
