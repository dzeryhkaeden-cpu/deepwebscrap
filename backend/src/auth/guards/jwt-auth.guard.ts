import {
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator';
import type { AuthenticatedUser } from '../../common/types/authenticated-user';
import { ApiKeysService } from '../api-keys.service';

/**
 * Garde d'authentification globale.
 * Accepte soit un jeton Bearer JWT, soit une cle API (en-tete X-API-Key).
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private readonly reflector: Reflector,
    private readonly apiKeys: ApiKeysService,
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Les WebSockets sont authentifies lors du handshake (voir RealtimeGateway)
    if (context.getType() !== 'http') return true;

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedUser }>();
    const apiKey = request.headers['x-api-key'];

    if (typeof apiKey === 'string' && apiKey.trim().length > 0) {
      request.user = await this.apiKeys.authenticate(apiKey);
      return true;
    }

    const result = await super.canActivate(context);
    return result as boolean;
  }

  handleRequest<TUser = AuthenticatedUser>(
    err: Error | null,
    user: TUser | false,
    info: Error | null,
  ): TUser {
    if (err || !user) {
      throw err ?? new UnauthorizedException('Authentification requise');
    }
    return user;
  }
}
