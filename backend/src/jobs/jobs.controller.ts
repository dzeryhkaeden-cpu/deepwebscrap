import {
  Body,
  Controller,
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
import { CreateJobDto } from './dto/create-job.dto';
import { QueryJobLogsDto } from './dto/query-job-logs.dto';
import { QueryJobsDto } from './dto/query-jobs.dto';
import { JobsService } from './jobs.service';

@ApiTags('Jobs')
@ApiBearerAuth('access-token')
@Controller('jobs')
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Creer un job de scraping (mis en file BullMQ)' })
  @ApiCreatedResponse({ description: 'Job cree' })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateJobDto,
    @Req() request: Request,
  ) {
    return this.jobs.create(actor, dto, requestMetadata(request));
  }

  @Get()
  @ApiOperation({ summary: 'Lister les jobs avec filtres et pagination' })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryJobsDto) {
    return this.jobs.list(actor, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail d un job (avec 20 derniers logs)' })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.jobs.findOne(actor, id);
  }

  @Get(':id/logs')
  @ApiOperation({ summary: "Historique d execution detaille du job" })
  logs(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: QueryJobLogsDto,
  ) {
    return this.jobs.logs(actor, id, query);
  }

  @Post(':id/start')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Demarrer un job en file' })
  start(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.jobs.start(actor, id, requestMetadata(request));
  }

  @Post(':id/pause')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mettre un job en pause' })
  pause(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.jobs.pause(actor, id, requestMetadata(request));
  }

  @Post(':id/resume')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Reprendre un job en pause' })
  resume(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.jobs.resume(actor, id, requestMetadata(request));
  }

  @Post(':id/cancel')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Annuler un job (arret cooperatif du worker)' })
  cancel(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.jobs.cancel(actor, id, requestMetadata(request));
  }

  @Post(':id/retry')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Relancer un job echoue ou annule' })
  retry(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.jobs.retry(actor, id, requestMetadata(request));
  }
}
