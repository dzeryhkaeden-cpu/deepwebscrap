import { PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';

const prisma = new PrismaClient();

const PASSWORD_PATTERN = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{10,}$/;

/**
 * Initialisation du premier compte administrateur.
 * Aucune donnee de demonstration n'est creee : uniquement le compte de service.
 */
async function main(): Promise<void> {
  const email = (process.env.SEED_ADMIN_EMAIL ?? 'admin@deepwebscraper.local').trim().toLowerCase();
  const name = process.env.SEED_ADMIN_NAME ?? 'DeepWebScraper Admin';

  let password = process.env.SEED_ADMIN_PASSWORD ?? '';
  let generated = false;

  if (!password) {
    password = randomBytes(18).toString('base64url');
    generated = true;
  }

  if (!PASSWORD_PATTERN.test(password) && !generated) {
    throw new Error(
      'SEED_ADMIN_PASSWORD invalide : 10 caracteres minimum, une majuscule, une minuscule et un chiffre',
    );
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`Compte administrateur deja present : ${email}`);
    return;
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const admin = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name,
      role: Role.ADMIN,
      isActive: true,
      quotaMaxJobs: 100,
      quotaMaxConcurrentJobs: 5,
      quotaMaxResultsPerJob: 1000000,
      quotaMaxPagesPerJob: 10000,
    },
    select: { id: true, email: true, role: true },
  });

  console.log(`Compte administrateur cree : ${admin.email} (${admin.id})`);

  if (generated) {
    console.warn(
      [
        '',
        'Mot de passe genere aleatoirement (affiche une seule fois, non stocke en clair) :',
        `  ${password}`,
        'Definissez SEED_ADMIN_PASSWORD pour controler ce mot de passe.',
        '',
      ].join('\n'),
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error('Echec du seed :', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
