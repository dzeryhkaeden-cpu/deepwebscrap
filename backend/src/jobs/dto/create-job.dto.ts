import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { JobPriority } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsISO8601,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateJobDto {
  @ApiProperty({ description: 'Cible a scraper' })
  @IsUUID()
  targetId!: string;

  @ApiProperty({ description: 'Extracteur a appliquer' })
  @IsUUID()
  extractorId!: string;

  @ApiPropertyOptional({ description: 'Nom du job', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ enum: JobPriority, default: JobPriority.NORMAL })
  @IsOptional()
  @IsEnum(JobPriority)
  priority?: JobPriority;

  @ApiPropertyOptional({ description: 'Nombre maximal de pages (borne par la cible et les quotas)' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  maxPages?: number;

  @ApiPropertyOptional({ description: 'Profondeur maximale de navigation', maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDepth?: number;

  @ApiPropertyOptional({ description: 'Proxy autorise a utiliser' })
  @IsOptional()
  @IsUUID()
  proxyId?: string;

  @ApiPropertyOptional({ description: 'Planifier le demarrage (ISO 8601)' })
  @IsOptional()
  @IsISO8601()
  scheduledFor?: string;
}
