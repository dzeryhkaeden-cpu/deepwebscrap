import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class VerifyTargetDto {
  @ApiPropertyOptional({ description: 'Verifier egalement robots.txt', default: true })
  @IsOptional()
  @IsBoolean()
  checkRobots?: boolean;
}
