import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { TargetType } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const toStringArray = ({ value }: { value: unknown }): string[] | undefined => {
  if (value === undefined || value === null) return undefined;
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean);
  if (typeof value === 'string') {
    return value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return undefined;
};

export class CreateTargetDto {
  @ApiProperty({ example: 'Blog technique', maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: 'https://example.com/blog', description: 'URL de depart (http/https)' })
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true }, { message: 'URL invalide' })
  @MaxLength(2048)
  url!: string;

  @ApiPropertyOptional({ enum: TargetType, default: TargetType.STATIC })
  @IsOptional()
  @IsEnum(TargetType)
  type?: TargetType;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({
    description: 'Domaines autorises (par defaut le domaine de l URL)',
    example: ['example.com', 'www.example.com'],
    type: [String],
  })
  @IsOptional()
  @Transform(toStringArray)
  @IsArray()
  @IsString({ each: true })
  @MaxLength(253, { each: true })
  allowedDomains?: string[];

  @ApiPropertyOptional({ description: 'Profondeur de navigation maximale', default: 2, maximum: 10 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDepth?: number;

  @ApiPropertyOptional({ description: 'Pages maximales par job', default: 100, maximum: 100000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100000)
  maxPages?: number;

  @ApiPropertyOptional({ description: 'Delai entre deux requetes (ms)', default: 1000, maximum: 60000 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(60000)
  requestDelayMs?: number;

  @ApiPropertyOptional({ description: 'Respecter robots.txt', default: true })
  @IsOptional()
  @IsBoolean()
  respectRobotsTxt?: boolean;

  @ApiPropertyOptional({ description: 'La cible necessite une authentification autorisee' })
  @IsOptional()
  @IsBoolean()
  requiresAuth?: boolean;

  @ApiPropertyOptional({
    description:
      'Parametres de connexion (chiffres au repos). Ex: { loginUrl, usernameField, passwordField, username, password, submitSelector, waitForSelector }',
    type: Object,
  })
  @IsOptional()
  @IsObject()
  authConfig?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Cookies autorises (chiffres au repos)', type: Object })
  @IsOptional()
  @IsObject()
  cookies?: Record<string, string>;

  @ApiPropertyOptional({ description: 'En-tetes HTTP additionnels (chiffres au repos)', type: Object })
  @IsOptional()
  @IsObject()
  headers?: Record<string, string>;
}
