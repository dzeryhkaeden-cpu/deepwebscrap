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
import { CreateExtractorDto } from './dto/create-extractor.dto';
import { QueryExtractorsDto } from './dto/query-extractors.dto';
import { TestExtractorDto } from './dto/test-extractor.dto';
import { UpdateExtractorDto } from './dto/update-extractor.dto';
import { ExtractorsService } from './extractors.service';

@ApiTags('Extractors')
@ApiBearerAuth('access-token')
@Controller('extractors')
export class ExtractorsController {
  constructor(private readonly extractors: ExtractorsService) {}

  @Post()
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Creer un extracteur avec ses regles (CSS, XPath, regex)' })
  @ApiCreatedResponse({ description: 'Extracteur cree' })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateExtractorDto,
    @Req() request: Request,
  ) {
    return this.extractors.create(actor, dto, requestMetadata(request));
  }

  @Get()
  @ApiOperation({ summary: 'Lister les extracteurs accessibles' })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryExtractorsDto) {
    return this.extractors.list(actor, query);
  }

  @Post('test')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tester des regles ad hoc avant sauvegarde' })
  testAdHoc(@CurrentUser() actor: AuthenticatedUser, @Body() dto: TestExtractorDto) {
    return this.extractors.test(actor, null, dto);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail d un extracteur avec ses regles' })
  findOne(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.extractors.findOne(actor, id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.ANALYST)
  @ApiOperation({ summary: 'Modifier un extracteur (remplace les regles si fournies)' })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExtractorDto,
    @Req() request: Request,
  ) {
    return this.extractors.update(actor, id, dto, requestMetadata(request));
  }

  @Delete(':id')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Supprimer un extracteur (suppression logique)' })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() request: Request,
  ) {
    return this.extractors.remove(actor, id, requestMetadata(request));
  }

  @Post(':id/test')
  @Roles(Role.ADMIN, Role.ANALYST)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Tester un extracteur sur une URL ou un HTML fourni' })
  test(
    @CurrentUser() actor: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TestExtractorDto,
  ) {
    return this.extractors.test(actor, id, dto);
  }
}
