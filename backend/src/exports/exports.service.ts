import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import * as ExcelJS from 'exceljs';
import { PassThrough, Readable } from 'node:stream';
import type { ResultRow } from '../results/results.service';
import type { ExportFormat } from '../results/dto/export-results.dto';
import { buildCsvHeader, buildCsvRow, flattenObject } from './csv.util';

export interface ExportStream {
  stream: Readable;
  contentType: string;
  filename: string;
}

const META_COLUMNS = ['id', 'jobId', 'targetId', 'url', 'extractedAt', 'createdAt'];

type RowSource = AsyncIterable<ResultRow[]>;

/**
 * Generation des exports JSON, NDJSON, CSV et XLSX en flux.
 * Aucune limite memoire : les resultats sont consommes par lots.
 */
@Injectable()
export class ExportsService {
  private readonly logger = new Logger(ExportsService.name);

  async createStream(
    format: ExportFormat,
    rows: RowSource,
    options: { columns?: string[] } = {},
  ): Promise<ExportStream> {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');

    switch (format) {
      case 'ndjson':
        return {
          stream: Readable.from(this.ndjson(rows)),
          contentType: 'application/x-ndjson; charset=utf-8',
          filename: `deepwebscraper-results-${stamp}.ndjson`,
        };
      case 'json':
        return {
          stream: Readable.from(this.json(rows)),
          contentType: 'application/json; charset=utf-8',
          filename: `deepwebscraper-results-${stamp}.json`,
        };
      case 'csv':
        return {
          stream: Readable.from(this.csv(rows, options.columns)),
          contentType: 'text/csv; charset=utf-8',
          filename: `deepwebscraper-results-${stamp}.csv`,
        };
      case 'xlsx':
        return this.xlsx(rows, options.columns, stamp);
      default:
        throw new BadRequestException(`Format d export non supporte : ${String(format)}`);
    }
  }

  private async *ndjson(rows: RowSource): AsyncGenerator<string> {
    for await (const batch of rows) {
      for (const row of batch) {
        yield `${JSON.stringify(this.serialize(row))}\n`;
      }
    }
  }

  private async *json(rows: RowSource): AsyncGenerator<string> {
    yield '[\n';
    let first = true;

    for await (const batch of rows) {
      for (const row of batch) {
        if (!first) yield ',\n';
        first = false;
        yield JSON.stringify(this.serialize(row));
      }
    }

    yield '\n]\n';
  }

  private async *csv(rows: RowSource, requested?: string[]): AsyncGenerator<string> {
    let columns: string[] | null =
      requested && requested.length > 0 ? [...META_COLUMNS, ...requested] : null;
    let wroteHeader = false;

    for await (const batch of rows) {
      if (!columns) {
        columns = this.deriveColumns(batch);
      }
      if (!wroteHeader) {
        // BOM UTF-8 pour une ouverture correcte dans Excel
        yield `\ufeff${buildCsvHeader(columns)}`;
        wroteHeader = true;
      }
      for (const row of batch) {
        yield buildCsvRow(columns, this.flattenRow(row));
      }
    }

    if (!wroteHeader) {
      yield `\ufeff${buildCsvHeader(columns ?? META_COLUMNS)}`;
    }
  }

  private async xlsx(
    rows: RowSource,
    requested: string[] | undefined,
    stamp: string,
  ): Promise<ExportStream> {
    const pass = new PassThrough();
    const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: pass, useStyles: true });
    const sheet = workbook.addWorksheet('Resultats');

    void (async () => {
      try {
        let columns: string[] | null = null;

        for await (const batch of rows) {
          if (!columns) {
            columns = requested && requested.length > 0 ? [...META_COLUMNS, ...requested] : this.deriveColumns(batch);
            sheet.columns = columns.map((column) => ({
              header: column,
              key: column,
              width: Math.min(Math.max(column.length + 4, 12), 60),
            }));
            sheet.getRow(1).font = { bold: true };
            sheet.getRow(1).commit();
          }

          for (const row of batch) {
            const flat = this.flattenRow(row);
            sheet.addRow(columns.map((column) => flat[column] ?? '')).commit();
          }
        }

        if (!columns) {
          sheet.columns = META_COLUMNS.map((column) => ({ header: column, key: column, width: 20 }));
        }

        sheet.commit();
        await workbook.commit();
      } catch (error) {
        this.logger.error(`Echec de generation XLSX : ${(error as Error).message}`);
        pass.destroy(error as Error);
      }
    })();

    return {
      stream: pass,
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      filename: `deepwebscraper-results-${stamp}.xlsx`,
    };
  }

  private deriveColumns(batch: ResultRow[]): string[] {
    const keys = new Set<string>();
    for (const row of batch) {
      for (const key of Object.keys(this.flattenRow(row))) {
        keys.add(key);
      }
    }
    const dataColumns = [...keys].filter((key) => !META_COLUMNS.includes(key)).sort();
    return [...META_COLUMNS, ...dataColumns];
  }

  private flattenRow(row: ResultRow): Record<string, unknown> {
    const flat = flattenObject(row.data, 'data');
    return {
      id: row.id,
      jobId: row.jobId,
      targetId: row.targetId,
      url: row.url,
      extractedAt: row.extractedAt instanceof Date ? row.extractedAt.toISOString() : row.extractedAt,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
      ...flat,
    };
  }

  private serialize(row: ResultRow): Record<string, unknown> {
    return {
      id: row.id,
      jobId: row.jobId,
      targetId: row.targetId,
      url: row.url,
      contentHash: row.contentHash,
      data: row.data,
      extractedAt:
        row.extractedAt instanceof Date ? row.extractedAt.toISOString() : row.extractedAt,
      createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt,
    };
  }
}
