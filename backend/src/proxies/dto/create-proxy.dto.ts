import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ProxyProtocol } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateProxyDto {
  @ApiProperty({ example: 'Proxy datacenter EU' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  label!: string;

  @ApiProperty({ example: 'proxy.example.com' })
  @IsString()
  @MaxLength(253)
  @Matches(/^[a-zA-Z0-9.-]+$/, { message: 'Hote proxy invalide' })
  host!: string;

  @ApiProperty({ example: 3128 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(65535)
  port!: number;

  @ApiPropertyOptional({ enum: ProxyProtocol, default: ProxyProtocol.HTTP })
  @IsOptional()
  @IsEnum(ProxyProtocol)
  protocol?: ProxyProtocol;

  @ApiPropertyOptional({ description: 'Utilisateur (stocke en clair, mot de passe chiffre)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  username?: string;

  @ApiPropertyOptional({ description: 'Mot de passe (chiffre AES-256-GCM au repos)' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  password?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
