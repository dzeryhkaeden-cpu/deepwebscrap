import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { AuthService } from './auth.service';
import type { AccessTokenPayload } from './token.service';

/** Strategie JWT (Bearer) : verifie la signature puis recharge la session. */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService,
    private readonly auth: AuthService,
  ) {
    const secret = config.getOrThrow<string>('jwt.accessSecret');
    const issuer = config.get<string>('jwt.issuer');
    const audience = config.get<string>('jwt.audience');

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      ...(issuer ? { issuer } : {}),
      ...(audience ? { audience } : {}),
    });
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (!payload?.sub) throw new UnauthorizedException('Jeton invalide');
    return this.auth.validateAccessPayload(payload);
  }
}
