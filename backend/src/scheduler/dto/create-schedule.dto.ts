import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class CreateScheduleDto {
  @ApiProperty({ description: 'Cible a scraper periodiquement' })
  @IsUUID()
  targetId!: string;

  @ApiProperty({ description: 'Extracteur applique' })
  @IsUUID()
  extractorId!: string;

  @ApiProperty({ example: 'Veille quotidienne', maxLength: 120 })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiProperty({
    example: '0 6 * * *',
    description: 'Expression cron (5 champs) : minute heure jour mois jour-semaine',
  })
  @IsString()
  @MaxLength(120)
  @Matches(/^\s*\S+\s+\S+\s+\S+\s+\S+\s+\S+\s*$/, {
    message: 'Expression cron invalide (5 champs attendus)',
  })
  cron!: string;

  @ApiPropertyOptional({ example: 'Europe/Paris', default: 'UTC' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  timezone?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Comparer avec la collecte precedente', default: true })
  @IsOptional()
  @IsBoolean()
  compareChanges?: boolean;

  @ApiPropertyOptional({ description: 'Notifier l utilisateur en cas de changement', default: true })
  @IsOptional()
  @IsBoolean()
  notifyOnChange?: boolean;

  @ApiPropertyOptional({ description: 'Webhook appele lorsque des changements sont detectes' })
  @IsOptional()
  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  @MaxLength(2048)
  webhookUrl?: string;

  @ApiPropertyOptional({ description: 'Secret HMAC du webhook (chiffre au repos)' })
  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(200)
  webhookSecret?: string;
}
