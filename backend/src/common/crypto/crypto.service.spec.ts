import { ConfigService } from '@nestjs/config';
import { CryptoService } from './crypto.service';

const KEY_HEX = 'a'.repeat(64);
const KEY_BASE64 = Buffer.alloc(32, 7).toString('base64');

const buildService = (key: string = KEY_HEX): CryptoService =>
  new CryptoService({ getOrThrow: () => key } as unknown as ConfigService);

describe('CryptoService (AES-256-GCM)', () => {
  it('chiffre et dechiffre une chaine', () => {
    const service = buildService();
    const plaintext = 'cookie-de-session=tres-sensible';

    const encrypted = service.encrypt(plaintext);

    expect(encrypted.startsWith('enc:v1:')).toBe(true);
    expect(encrypted).not.toContain(plaintext);
    expect(service.decrypt(encrypted)).toBe(plaintext);
  });

  it('produit un chiffre different a chaque appel (IV aleatoire)', () => {
    const service = buildService();
    const first = service.encrypt('valeur');
    const second = service.encrypt('valeur');

    expect(first).not.toBe(second);
    expect(service.decrypt(first)).toBe('valeur');
    expect(service.decrypt(second)).toBe('valeur');
  });

  it('accepte une cle en base64', () => {
    const service = buildService(KEY_BASE64);
    expect(service.decrypt(service.encrypt('ok'))).toBe('ok');
  });

  it('refuse une cle invalide', () => {
    expect(() => buildService('trop-courte')).toThrow(/ENCRYPTION_KEY/);
  });

  it('detecte une donnee alteree', () => {
    const service = buildService();
    const encrypted = service.encrypt('integrite');
    const parts = encrypted.split(':');
    const tampered = `${parts[0]}:${parts[1]}:${parts[2]}:${parts[3].replace(/^../, 'ff')}`;

    expect(() => service.decrypt(tampered)).toThrow();
  });

  it('chiffre et dechiffre des objets JSON', () => {
    const service = buildService();
    const payload = { loginUrl: 'https://example.com/login', password: 'secret', retries: 3 };

    const json = service.encryptJson(payload);

    expect(service.decryptJson<typeof payload>(json)).toEqual(payload);
    expect(service.decryptOptional(json)).toEqual(payload);
    expect(service.decryptOptional(null)).toBeNull();
  });

  it('identifie les valeurs chiffrees', () => {
    const service = buildService();
    expect(CryptoService.isEncrypted(service.encrypt('x'))).toBe(true);
    expect(CryptoService.isEncrypted('clair')).toBe(false);
    expect(CryptoService.isEncrypted(undefined)).toBe(false);
  });

  it('calcule un hash SHA-256 deterministe', () => {
    expect(CryptoService.hashSha256('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('compare des secrets en temps constant', () => {
    expect(CryptoService.safeEquals('abcdef', 'abcdef')).toBe(true);
    expect(CryptoService.safeEquals('abcdef', 'abcdeg')).toBe(false);
    expect(CryptoService.safeEquals('abc', 'abcdef')).toBe(false);
  });
});
