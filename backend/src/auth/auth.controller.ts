import { Body, Controller, Get, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { requestMetadata } from '../common/utils/request.util';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { DisableTwoFactorDto, TotpCodeDto } from './dto/two-factor.dto';
import { TwoFactorService } from './two-factor.service';

const AUTH_THROTTLE = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly twoFactor: TwoFactorService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @Post('register')
  @ApiOperation({ summary: 'Creer un compte utilisateur (role READER par defaut)' })
  @ApiResponse({ status: 201, description: 'Compte cree, jetons emis' })
  @ApiResponse({ status: 409, description: 'Email deja utilise' })
  register(@Body() dto: RegisterDto, @Req() request: Request) {
    return this.auth.register(dto, requestMetadata(request));
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('login')
  @ApiOperation({ summary: 'Connexion (mot de passe + code TOTP si active)' })
  @ApiResponse({ status: 200, description: 'Connexion reussie' })
  @ApiUnauthorizedResponse({ description: 'Identifiants invalides' })
  @ApiTooManyRequestsResponse({ description: 'Compte verrouille ou trop de tentatives' })
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.auth.login(dto, requestMetadata(request));
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('refresh')
  @ApiOperation({ summary: 'Renouveler les jetons (rotation du refresh token)' })
  @ApiUnauthorizedResponse({ description: 'Refresh token invalide, expire ou reutilise' })
  refresh(@Body() dto: RefreshTokenDto, @Req() request: Request) {
    return this.auth.refresh(dto.refreshToken, requestMetadata(request));
  }

  @ApiBearerAuth('access-token')
  @HttpCode(HttpStatus.OK)
  @Post('logout')
  @ApiOperation({ summary: 'Revoquer la session courante (ou toutes les sessions)' })
  logout(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: LogoutDto,
    @Req() request: Request,
  ) {
    return this.auth.logout(user, dto, requestMetadata(request));
  }

  @ApiBearerAuth('access-token')
  @Get('me')
  @ApiOperation({ summary: "Profil de l'utilisateur connecte" })
  me(@CurrentUser('id') userId: string) {
    return this.auth.me(userId);
  }

  @ApiBearerAuth('access-token')
  @Throttle(AUTH_THROTTLE)
  @Post('2fa/setup')
  @ApiOperation({ summary: 'Generer un secret TOTP (2FA non encore activee)' })
  setupTwoFactor(@CurrentUser('id') userId: string) {
    return this.twoFactor.setup(userId);
  }

  @ApiBearerAuth('access-token')
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('2fa/enable')
  @ApiOperation({ summary: 'Activer la 2FA avec un premier code TOTP valide' })
  enableTwoFactor(@CurrentUser('id') userId: string, @Body() dto: TotpCodeDto) {
    return this.twoFactor.enable(userId, dto.code);
  }

  @ApiBearerAuth('access-token')
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @Post('2fa/disable')
  @ApiOperation({ summary: 'Desactiver la 2FA (mot de passe + code TOTP requis)' })
  disableTwoFactor(@CurrentUser('id') userId: string, @Body() dto: DisableTwoFactorDto) {
    return this.twoFactor.disable(userId, dto.password, dto.code);
  }
}
