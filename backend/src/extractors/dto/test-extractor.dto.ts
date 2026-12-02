import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ExtractorConfigDto } from './extractor-config.dto';
import { ExtractorRuleDto } from './extractor-rule.dto';

export class TestExtractorDto {
  @ApiPropertyOptional({ description: 'URL a tester (si html non fourni)' })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  url?: string;

  @ApiPropertyOptional({ description: 'HTML brut a tester hors ligne' })
  @IsOptional()
  @IsString()
  @MaxLength(2_000_000)
  html?: string;

  @ApiPropertyOptional({ description: 'Forcer le rendu Playwright (sites JavaScript)' })
  @IsOptional()
  @IsBoolean()
  renderDynamic?: boolean;

  @ApiPropertyOptional({ description: 'Regles ad hoc (sinon ceux de l extracteur)' })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ExtractorRuleDto)
  rules?: ExtractorRuleDto[];

  @ApiPropertyOptional({ description: 'Configuration ad hoc (sinon celle de l extracteur)' })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExtractorConfigDto)
  config?: ExtractorConfigDto;

  @ApiPropertyOptional({ description: 'Nombre maximal d enregistrements retournes', default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
