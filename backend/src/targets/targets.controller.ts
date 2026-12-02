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
import { ApiBearerAuth, ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import type { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { requestMetadata } from '../common/utils/request.util';
import { CreateTargetDto } from './dto/create-target.dto';
import { QueryTargetsDto } from './dto/query-targets.dto';
import { UpdateTargetDto } from './dto/update-target.dto';
import { VerifyTargetDto } from './dto/verify-target.dto';
import { TargetsService } from './targets.service';

@ApiTags('Targets')
@ApiBearerAuth('access-token')
@Controller('targets')
export class TargetsController {
  constructor(private readonly targets: TargetsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Ajouter une URL cible (validation SSRF + domaines autorises)' })
  @ApiCreatedResponse({ description: 'Cible creee' })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateTargetDto,
    @Req() request: Request,
  ) {
    return this.targets.create(actor, dto, requestMetadata(request));
  }

  @Get()
  @ApiOperation({ summary: 'Lister les cibles accessibles' })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryTargetsDto) {
    return this.targets.list(actor, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail d une cible' })
  findOne(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.targets.findOne(actor, id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Modifier une cible' })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTargetDto,
    @Req() request: Request,
  ) {
    return this.targets.update(actor, id, dto, requestMetadata(request));
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supprimer une cible (suppression logique)' })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.targets.remove(actor, id, requestMetadata(request));
  }

  @Post(':id/verify')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Verifier la disponibilite de la cible et son robots.txt' })
  verify(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VerifyTargetDto,
  ) {
    return this.targets.verify(actor, id, dto);
  }
}
