import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsArray, IsIn, IsOptional, IsString } from 'class-validator';
import { QueryResultsDto } from './query-results.dto';

export const EXPORT_FORMATS = ['json', 'csv', 'xlsx', 'ndjson'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

const toArray = ({ value }: { value: unknown }): string[] | undefined => {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) return value.map(String);
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean);
  return undefined;
};

export class ExportResultsDto extends QueryResultsDto {
  @ApiProperty({ enum: EXPORT_FORMATS, default: 'json', description: 'Format d export' })
  @IsIn(EXPORT_FORMATS as unknown as string[])
  format!: ExportFormat;

  @ApiPropertyOptional({
    description: 'Colonnes de donnees a inclure (par defaut toutes)',
    type: [String],
  })
  @IsOptional()
  @Transform(toArray)
  @IsArray()
  @IsString({ each: true })
  columns?: string[];
}
