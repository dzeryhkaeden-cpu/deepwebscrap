import type { Request } from 'express';

/** Metadonnees de requete utilisees pour l'audit (IP + user-agent). */
export function requestMetadata(request: Request): { ip?: string; userAgent?: string } {
  const forwarded = request.headers['x-forwarded-for'];
  const forwardedIp = Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim();
  const userAgent = request.headers['user-agent'];

  return {
    ip: forwardedIp || request.ip || request.socket?.remoteAddress || undefined,
    userAgent: typeof userAgent === 'string' ? userAgent : undefined,
  };
}
