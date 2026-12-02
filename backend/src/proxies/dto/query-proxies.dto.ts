import { ApiPropertyOptional } from '@nestjs/swagger';
import { ProxyStatus } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';

export class QueryProxiesDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ProxyStatus })
  @IsOptional()
  @IsEnum(ProxyStatus)
  status?: ProxyStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => value === 'true' || value === true)
  @IsBoolean()
  isActive?: boolean;
}
