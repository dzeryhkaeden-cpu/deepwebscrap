import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';

const PREFIX = 'enc:v1:';
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * Chiffrement symetrique AES-256-GCM des identifiants sensibles
 * (cookies, headers d'authentification, secrets 2FA, mots de passe de proxy).
 *
 * Format stocke : enc:v1:<iv hex>:<tag hex>:<ciphertext hex>
 */
@Injectable()
export class CryptoService {
  private readonly logger = new Logger(CryptoService.name);
  private readonly key: Buffer;

  constructor(private readonly config: ConfigService) {
    const raw = this.config.getOrThrow<string>('security.encryptionKey');
    this.key = CryptoService.parseKey(raw);
  }

  /** Accepte une cle de 32 octets en hexadecimal (64 car.) ou en base64. */
  static parseKey(raw: string): Buffer {
    const trimmed = (raw ?? '').trim().replace(/^["']|["']$/g, '');

    if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
      return Buffer.from(trimmed, 'hex');
    }

    const base64 = Buffer.from(trimmed, 'base64');
    if (base64.length === 32) {
      return base64;
    }

    throw new Error(
      'ENCRYPTION_KEY invalide : fournir 32 octets en hexadecimal (64 caracteres) ou en base64.',
    );
  }

  static isEncrypted(value: unknown): value is string {
    return typeof value === 'string' && value.startsWith(PREFIX);
  }

  encrypt(plaintext: string): string {
    if (typeof plaintext !== 'string') {
      throw new InternalServerErrorException('Valeur chiffrable invalide');
    }
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv, { authTagLength: TAG_BYTES });
    const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
  }

  decrypt(payload: string): string {
    if (!CryptoService.isEncrypted(payload)) {
      throw new InternalServerErrorException('Valeur chiffree invalide');
    }
    const parts = payload.slice(PREFIX.length).split(':');
    if (parts.length !== 3) {
      throw new InternalServerErrorException('Valeur chiffree invalide');
    }
    const [ivHex, tagHex, dataHex] = parts;
    const iv = Buffer.from(ivHex, 'hex');
    const tag = Buffer.from(tagHex, 'hex');
    const data = Buffer.from(dataHex, 'hex');

    if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
      throw new InternalServerErrorException('Valeur chiffree invalide');
    }

    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, iv, { authTagLength: TAG_BYTES });
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      this.logger.error('Echec de dechiffrement (cle invalide ou donnee alteree)');
      throw new InternalServerErrorException('Dechiffrement impossible');
    }
  }

  encryptJson(value: unknown): string {
    return this.encrypt(JSON.stringify(value));
  }

  decryptJson<T>(payload: string): T {
    return JSON.parse(this.decrypt(payload)) as T;
  }

  /** Chiffre uniquement si une valeur est presente (idempotent). */
  encryptOptional(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (CryptoService.isEncrypted(value)) return value;
    return this.encryptJson(value);
  }

  decryptOptional<T>(value: unknown): T | null {
    if (value === null || value === undefined) return null;
    if (!CryptoService.isEncrypted(value)) {
      // Compatibilite : valeur non chiffree heritee
      return value as T;
    }
    return this.decryptJson<T>(value);
  }

  /** Empreinte SHA-256 (comparaison de secrets hautes entropies, deduplication). */
  static hashSha256(value: string): string {
    return createHash('sha256').update(value, 'utf8').digest('hex');
  }

  static safeEquals(a: string, b: string): boolean {
    const bufferA = Buffer.from(a, 'utf8');
    const bufferB = Buffer.from(b, 'utf8');
    if (bufferA.length !== bufferB.length) return false;
    return timingSafeEqual(bufferA, bufferB);
  }
}
