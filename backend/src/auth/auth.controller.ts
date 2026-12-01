import { Controller, Get, Post, Body, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { CurrentUser } from './auth.decorators';
import { JwtAuthGuard } from './auth.guards';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new account' })
  register(@Body() dto: RegisterDto, @Req() request: Request) {
    return this.auth.register(dto, this.ip(request), request.header('user-agent'));
  }

  @Post('login')
  @ApiOperation({ summary: 'Authenticate with email and password' })
  login(@Body() dto: LoginDto, @Req() request: Request) {
    return this.auth.login(dto, this.ip(request), request.header('user-agent'));
  }

  @Post('refresh')
  @ApiOperation({ summary: 'Rotate refresh session and issue new tokens' })
  refresh(@Body() dto: RefreshDto, @Req() request: Request) {
    return this.auth.refresh(dto.refreshToken, this.ip(request), request.header('user-agent'));
  }

  @Post('logout')
  @ApiOperation({ summary: 'Revoke the supplied refresh session' })
  logout(@Body() dto: RefreshDto) {
    return this.auth.logout(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated user' })
  me(@CurrentUser() user: { sub: string }) {
    return this.auth.me(user.sub);
  }

  private ip(request: Request): string | undefined {
    return request.ip;
  }
}
