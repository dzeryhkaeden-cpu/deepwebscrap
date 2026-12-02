import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { ExtractorConfigDto } from './extractor-config.dto';
import { ExtractorRuleDto } from './extractor-rule.dto';

export class CreateExtractorDto {
  @ApiProperty({ example: 'Articles du blog' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ description: 'Cible associee (optionnelle)' })
  @IsOptional()
  @IsUUID()
  targetId?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: ExtractorConfigDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => ExtractorConfigDto)
  config?: ExtractorConfigDto;

  @ApiProperty({ type: [ExtractorRuleDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ExtractorRuleDto)
  rules!: ExtractorRuleDto[];
}
