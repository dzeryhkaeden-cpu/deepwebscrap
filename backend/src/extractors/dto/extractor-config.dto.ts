import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class PaginationDto {
  @ApiPropertyOptional({ description: 'Selecteur CSS du lien page suivante' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  nextSelector?: string;

  @ApiPropertyOptional({ description: 'Nombre maximal de pages suivies', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  maxPages?: number;

  @ApiPropertyOptional({ description: 'Motif sur le HTML pour deduire l URL suivante' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  urlPattern?: string;

  @ApiPropertyOptional({ enum: ['link', 'url-pattern'] })
  @IsOptional()
  @IsIn(['link', 'url-pattern'])
  mode?: 'link' | 'url-pattern';
}

export class FollowLinksDto {
  @ApiPropertyOptional({ description: 'Selecteur CSS des liens a suivre' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  selector?: string;

  @ApiPropertyOptional({ description: 'Filtre regex applique aux URLs candidates' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  urlPattern?: string;
}

export class WaitForDto {
  @ApiPropertyOptional({ description: 'Selecteur a attendre avant extraction' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  selector?: string;

  @ApiPropertyOptional({ description: 'Delai maximal en ms', default: 15000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(100)
  @Max(120000)
  timeoutMs?: number;
}

export class ExtractorConfigDto {
  @ApiPropertyOptional({ description: 'Conteneur repetitif des enregistrements', example: 'article' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  itemSelector?: string;

  @ApiPropertyOptional({ type: PaginationDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => PaginationDto)
  pagination?: PaginationDto;

  @ApiPropertyOptional({ type: FollowLinksDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => FollowLinksDto)
  followLinks?: FollowLinksDto;

  @ApiPropertyOptional({ type: WaitForDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => WaitForDto)
  waitFor?: WaitForDto;

  @ApiPropertyOptional({ description: 'Forcer le rendu via Playwright' })
  @IsOptional()
  @IsBoolean()
  dynamic?: boolean;

  @ApiPropertyOptional({ description: 'Champs servant a dedupliquer les enregistrements', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  dedupeFields?: string[];

  @ApiPropertyOptional({ description: 'Limite d enregistrements par page' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10000)
  limitPerPage?: number;
}
