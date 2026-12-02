import { ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { AuthenticatedUser } from '../types/authenticated-user';

/** Verifie que l'utilisateur est proprietaire de la ressource ou administrateur. */
export function assertOwnership(
  actor: AuthenticatedUser,
  ownerId: string | null | undefined,
  resource = 'ressource',
): void {
  if (actor.role === Role.ADMIN) return;
  if (!ownerId || ownerId !== actor.id) {
    throw new ForbiddenException(`Acces refuse a cette ${resource}`);
  }
}

/** Restreint l'acces aux administrateurs. */
export function assertAdmin(actor: AuthenticatedUser): void {
  if (actor.role !== Role.ADMIN) {
    throw new ForbiddenException('Operation reservee aux administrateurs');
  }
}
