import { Role } from '@prisma/client';

/** Utilisateur attache a la requete apres authentification (JWT ou cle API). */
export interface AuthenticatedUser {
  id: string;
  email: string;
  role: Role;
  sessionId?: string;
  viaApiKey?: boolean;
}

/** Metadonnees de requete utiles pour l'audit. */
export interface RequestMetadata {
  ip?: string;
  userAgent?: string;
}
