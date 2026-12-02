import { Injectable } from '@nestjs/common';
import * as argon2 from 'argon2';

/**
 * Hashage des mots de passe avec Argon2id.
 * Parametres conformes aux recommandations OWASP (19 Mio, 2 iterations, 1 thread).
 */
@Injectable()
export class PasswordService {
  private readonly options: argon2.Options = {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  };

  async hash(plainPassword: string): Promise<string> {
    return argon2.hash(plainPassword, this.options);
  }

  async verify(hash: string, plainPassword: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, plainPassword);
    } catch {
      return false;
    }
  }

  /** Indique si le hash doit etre recalcule (parametres obsoletes). */
  needsRehash(hash: string): boolean {
    try {
      return argon2.needsRehash(hash, this.options);
    } catch {
      return true;
    }
  }
}
