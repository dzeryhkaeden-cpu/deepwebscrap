import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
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
import { CreateProxyDto } from './dto/create-proxy.dto';
import { QueryProxiesDto } from './dto/query-proxies.dto';
import { ProxiesService } from './proxies.service';

@ApiTags('Proxies')
@ApiBearerAuth('access-token')
@Controller('proxies')
export class ProxiesController {
  constructor(private readonly proxies: ProxiesService) {}

  @Get()
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Lister les proxys autorises' })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryProxiesDto) {
    return this.proxies.list(actor, query);
  }

  @Post()
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Declarer un proxy autorise (ADMIN)' })
  @ApiCreatedResponse({ description: 'Proxy cree' })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateProxyDto,
    @Req() request: Request,
  ) {
    return this.proxies.create(actor, dto, requestMetadata(request));
  }

  @Get('health')
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Verifier la disponibilite et la latence des proxys' })
  health(@CurrentUser() actor: AuthenticatedUser) {
    return this.proxies.checkHealth(actor);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supprimer un proxy' })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.proxies.remove(actor, id, requestMetadata(request));
  }
}
