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
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { QuerySchedulesDto } from './dto/query-schedules.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';
import { SchedulerService } from './scheduler.service';

@ApiTags('Scheduler')
@ApiBearerAuth('access-token')
@Controller('schedules')
export class SchedulerController {
  constructor(private readonly scheduler: SchedulerService) {}

  @Post()
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Planifier une collecte periodique (cron)' })
  @ApiCreatedResponse({ description: 'Planification creee' })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateScheduleDto,
    @Req() request: Request,
  ) {
    return this.scheduler.create(actor, dto, requestMetadata(request));
  }

  @Get()
  @ApiOperation({ summary: 'Lister les planifications' })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QuerySchedulesDto) {
    return this.scheduler.list(actor, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail d une planification' })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.scheduler.findOne(actor, id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Modifier une planification (recalcul de la prochaine execution)' })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScheduleDto,
    @Req() request: Request,
  ) {
    return this.scheduler.update(actor, id, dto, requestMetadata(request));
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supprimer une planification' })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.scheduler.remove(actor, id, requestMetadata(request));
  }

  @Post(':id/run')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Declencher immediatement une planification' })
  trigger(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.scheduler.trigger(actor, id);
  }
}
