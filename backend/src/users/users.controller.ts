import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CreateApiKeyDto } from '../auth/dto/api-key.dto';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { requestMetadata } from '../common/utils/request.util';
import { CreateUserDto } from './dto/create-user.dto';
import { QueryUsersDto } from './dto/query-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Lister les utilisateurs (ADMIN)' })
  @ApiOkResponse({ description: 'Liste paginee' })
  list(@Query() query: QueryUsersDto) {
    return this.users.list(query);
  }

  @Get('me/api-keys')
  @ApiOperation({ summary: 'Lister ses cles API personnelles' })
  listApiKeys(@CurrentUser('id') userId: string) {
    return this.users.listApiKeys(userId);
  }

  @Post('me/api-keys')
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Creer une cle API personnelle (valeur affichee une seule fois)' })
  @ApiCreatedResponse({ description: 'Cle creee' })
  createApiKey(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateApiKeyDto,
    @Req() request: Request,
  ) {
    return this.users.createApiKey(userId, dto, requestMetadata(request));
  }

  @Delete('me/api-keys/:keyId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoquer une de ses cles API' })
  revokeApiKey(
    @CurrentUser('id') userId: string,
    @Param('keyId', ParseUUIDPipe) keyId: string,
    @Req() request: Request,
  ) {
    return this.users.revokeApiKey(userId, keyId, requestMetadata(request));
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consulter un profil (soi-meme ou ADMIN)' })
  findOne(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.users.findOne(actor, id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Modifier un profil (soi-meme ou ADMIN)' })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @Req() request: Request,
  ) {
    return this.users.update(actor, id, dto, requestMetadata(request));
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supprimer un compte (suppression logique, ADMIN)' })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.users.remove(actor, id, requestMetadata(request));
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Creer un utilisateur (ADMIN)' })
  @ApiCreatedResponse({ description: 'Utilisateur cree' })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateUserDto,
    @Req() request: Request,
  ) {
    return this.users.create(actor, dto, requestMetadata(request));
  }
}
