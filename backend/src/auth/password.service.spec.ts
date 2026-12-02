import { PasswordService } from './password.service';

describe('PasswordService (Argon2id)', () => {
  const service = new PasswordService();

  it('produit un hash Argon2id verifiable', async () => {
    const hash = await service.hash('Str0ngPassw0rd!');

    expect(hash.startsWith('$argon2id$')).toBe(true);
    await expect(service.verify(hash, 'Str0ngPassw0rd!')).resolves.toBe(true);
    await expect(service.verify(hash, 'mauvais-mot-de-passe')).resolves.toBe(false);
  });

  it('genere un sel different pour chaque hash', async () => {
    const [first, second] = await Promise.all([
      service.hash('Str0ngPassw0rd!'),
      service.hash('Str0ngPassw0rd!'),
    ]);
    expect(first).not.toBe(second);
  });

  it('ne demande pas de rehash pour un hash courant', async () => {
    const hash = await service.hash('Str0ngPassw0rd!');
    expect(service.needsRehash(hash)).toBe(false);
  });
});
