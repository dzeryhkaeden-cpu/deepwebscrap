import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { authenticator } from 'otplib';
import { CryptoService } from '../common/crypto/crypto.service';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordService } from './password.service';

const ISSUER = 'DeepWebScraper';

/** Authentification a deux facteurs TOTP (RFC 6238). */
@Injectable()
export class TwoFactorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly crypto: CryptoService,
    private readonly passwords: PasswordService,
  ) {
    authenticator.options = { window: 1, step: 30, digits: 6 };
  }

  /** Genere un secret TOTP et l'enregistre chiffre (2FA non activee). */
  async setup(userId: string): Promise<{ secret: string; otpauthUrl: string }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, email: true, twoFactorEnabled: true },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');

    if (user.twoFactorEnabled) {
      throw new BadRequestException(
        'La double authentification est deja active. Desactivez-la avant de regenerer un secret.',
      );
    }

    const secret = authenticator.generateSecret();
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        twoFactorSecret: this.crypto.encrypt(secret),
        twoFactorEnabled: false,
        twoFactorConfirmedAt: null,
      },
    });

    return {
      secret,
      otpauthUrl: authenticator.keyuri(user.email, ISSUER, secret),
    };
  }

  /** Confirme l'activation avec un premier code valide. */
  async enable(userId: string, code: string): Promise<{ twoFactorEnabled: true }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, twoFactorEnabled: true, twoFactorSecret: true },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    if (user.twoFactorEnabled) throw new BadRequestException('La double authentification est deja activee');
    if (!user.twoFactorSecret) {
      throw new BadRequestException('Aucun secret 2FA en attente : lancez /auth/2fa/setup');
    }

    if (!this.verifyWithSecret(user.twoFactorSecret, code)) {
      throw new UnauthorizedException('Code de verification invalide');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true, twoFactorConfirmedAt: new Date() },
    });

    return { twoFactorEnabled: true };
  }

  /** Desactive la 2FA apres verification du mot de passe et d'un code. */
  async disable(
    userId: string,
    password: string,
    code: string,
  ): Promise<{ twoFactorEnabled: false }> {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: { id: true, passwordHash: true, twoFactorEnabled: true, twoFactorSecret: true },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    if (!user.twoFactorEnabled) throw new BadRequestException('La double authentification n est pas activee');

    const passwordValid = await this.passwords.verify(user.passwordHash, password);
    if (!passwordValid) throw new UnauthorizedException('Mot de passe invalide');

    if (!user.twoFactorSecret || !this.verifyWithSecret(user.twoFactorSecret, code)) {
      throw new UnauthorizedException('Code de verification invalide');
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: false, twoFactorSecret: null, twoFactorConfirmedAt: null },
    });

    return { twoFactorEnabled: false };
  }

  /** Verifie un code TOTP contre le secret chiffre de l'utilisateur. */
  async verifyForUser(encryptedSecret: string | null, code: string): Promise<boolean> {
    if (!encryptedSecret) return false;
    return this.verifyWithSecret(encryptedSecret, code);
  }

  private verifyWithSecret(encryptedSecret: string, code: string): boolean {
    if (!/^\d{6}$/.test(code.trim())) return false;
    try {
      const secret = this.crypto.decrypt(encryptedSecret);
      return authenticator.verify({ token: code.trim(), secret });
    } catch {
      return false;
    }
  }
}
