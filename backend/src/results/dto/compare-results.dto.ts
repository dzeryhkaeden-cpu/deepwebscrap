import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';

export class CompareResultsDto {
  @ApiProperty({ description: 'Job de reference (collecte ancienne)' })
  @IsUUID()
  baseJobId!: string;

  @ApiProperty({ description: 'Job a comparer (collecte recente)' })
  @IsUUID()
  compareJobId!: string;
}
