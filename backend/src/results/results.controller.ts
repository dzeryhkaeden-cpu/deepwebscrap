import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { AuditService } from '../audit/audit.service';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../common/types/authenticated-user';
import { ExportsService } from '../exports/exports.service';
import { CompareResultsDto } from './dto/compare-results.dto';
import { ExportResultsDto } from './dto/export-results.dto';
import { QueryResultsDto } from './dto/query-results.dto';
import { ResultsService } from './results.service';

@ApiTags('Results')
@ApiBearerAuth('access-token')
@Controller('results')
export class ResultsController {
  constructor(
    private readonly results: ResultsService,
    private readonly exports: ExportsService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Consulter les resultats (recherche plein texte + filtres + pagination)' })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryResultsDto) {
    return this.results.list(actor, query);
  }

  @Get('export')
  @ApiProduces('application/json', 'text/csv', 'application/x-ndjson', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  @ApiOperation({ summary: 'Exporter les resultats (json, csv, xlsx, ndjson) en flux' })
  async export(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: ExportResultsDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<StreamableFile> {
    const exportStream = await this.exports.createStream(
      query.format,
      this.results.iterate(actor, query),
      { columns: query.columns },
    );

    response.set({
      'Content-Type': exportStream.contentType,
      'Content-Disposition': `attachment; filename="${exportStream.filename}"`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });

    await this.audit.record({
      userId: actor.id,
      action: 'results.export',
      resource: 'result',
      result: 'SUCCESS',
      metadata: {
        format: query.format,
        jobId: query.jobId ?? null,
        targetId: query.targetId ?? null,
        query: query.q ?? null,
      },
    });

    return new StreamableFile(exportStream.stream);
  }

  @Get('compare')
  @ApiOperation({ summary: 'Comparer deux collectes (ajouts, suppressions, modifications)' })
  compare(@CurrentUser() actor: AuthenticatedUser, @Query() query: CompareResultsDto) {
    return this.results.compare(actor, query.baseJobId, query.compareJobId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Detail d un resultat' })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.results.findOne(actor, id);
  }
}
