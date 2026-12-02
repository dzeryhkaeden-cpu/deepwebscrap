import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { Prisma } from '@prisma/client';
import { Request } from 'express';

interface ErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
  path: string;
  timestamp: string;
  requestId?: string;
}

/**
 * Gestion centralisee des exceptions : normalise les erreurs HTTP et Prisma,
 * journalise sans exposer de details internes au client.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    if (host.getType() !== 'http') {
      // Les gateways WebSocket gerent leurs propres erreurs
      if (exception instanceof Error) {
        this.logger.error(`Exception non HTTP : ${exception.message}`);
      }
      return;
    }

    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest<Request & { id?: string }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Erreur interne du serveur';
    let error = 'Internal Server Error';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const payload = exception.getResponse();
      if (typeof payload === 'string') {
        message = payload;
        error = exception.name;
      } else if (typeof payload === 'object' && payload !== null) {
        const body = payload as Record<string, unknown>;
        message = (body.message as string | string[]) ?? exception.message;
        error = (body.error as string) ?? exception.name;
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      ({ status, message, error } = this.mapPrismaError(exception));
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.BAD_REQUEST;
      error = 'Bad Request';
      message = 'Donnees invalides pour la base de donnees';
    } else if (exception instanceof Error) {
      this.logger.error(
        `Erreur non geree sur ${request?.method} ${request?.url} : ${exception.message}`,
        exception.stack,
      );
    }

    const body: ErrorBody = {
      statusCode: status,
      error,
      message,
      path: request?.url ?? '',
      timestamp: new Date().toISOString(),
      ...(request?.id ? { requestId: request.id } : {}),
    };

    if (status >= 500) {
      this.logger.error(
        `[${status}] ${request?.method} ${request?.url} - ${JSON.stringify(message)}`,
      );
    } else if (status !== HttpStatus.NOT_FOUND || !this.isStaticAsset(request?.url)) {
      this.logger.warn(`[${status}] ${request?.method} ${request?.url} - ${JSON.stringify(message)}`);
    }

    // L'adaptateur n'est disponible qu'apres l'initialisation de l'application
    const adapter = this.adapterHost.httpAdapter;
    if (adapter && !adapter.isHeadersSent(response)) {
      adapter.reply(response, body, status);
    }
  }

  private isStaticAsset(url?: string): boolean {
    return Boolean(url && /\.(?:ico|png|svg|css|js|map|woff2?)$/i.test(url));
  }

  private mapPrismaError(exception: Prisma.PrismaClientKnownRequestError): {
    status: number;
    message: string;
    error: string;
  } {
    switch (exception.code) {
      case 'P2002':
        return {
          status: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: `Valeur en conflit sur : ${(exception.meta?.target as string[] | undefined)?.join(', ') ?? 'contrainte unique'}`,
        };
      case 'P2003':
        return {
          status: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: 'Reference inexistante (contrainte de cle etrangere)',
        };
      case 'P2025':
        return {
          status: HttpStatus.NOT_FOUND,
          error: 'Not Found',
          message: 'Ressource introuvable',
        };
      case 'P2014':
        return {
          status: HttpStatus.CONFLICT,
          error: 'Conflict',
          message: 'Operation refusee : relation obligatoire violee',
        };
      default:
        return {
          status: HttpStatus.BAD_REQUEST,
          error: 'Bad Request',
          message: `Erreur de base de donnees (${exception.code})`,
        };
    }
  }
}
