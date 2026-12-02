import { ApiPropertyOptional } from '@nestjs/swagger';
import { TargetType } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class QueryTargetsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: TargetType })
  @IsOptional()
  @IsEnum(TargetType)
  type?: TargetType;

  @ApiPropertyOptional({ description: 'Filtrer sur les cibles actives' })
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ description: 'Recherche sur le nom ou l URL' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  search?: string;
}
