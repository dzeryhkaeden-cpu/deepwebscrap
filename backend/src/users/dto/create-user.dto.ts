import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Role } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'analyst@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Str0ngPassw0rd!', minLength: 10 })
  @IsString()
  @MinLength(10)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Le mot de passe doit contenir une minuscule, une majuscule et un chiffre',
  })
  password!: string;

  @ApiPropertyOptional({ example: 'Jean Dupont' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ enum: Role, default: Role.READER })
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @ApiPropertyOptional({ description: 'Nombre maximal de jobs', example: 10 })
  @IsOptional()
  @IsInt()
  @Min(0)
  quotaMaxJobs?: number;

  @ApiPropertyOptional({ description: 'Jobs simultanes autorises', example: 2 })
  @IsOptional()
  @IsInt()
  @Min(1)
  quotaMaxConcurrentJobs?: number;

  @ApiPropertyOptional({ description: 'Resultats maximaux par job', example: 50000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  quotaMaxResultsPerJob?: number;

  @ApiPropertyOptional({ description: 'Pages maximales par job', example: 2000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  quotaMaxPagesPerJob?: number;
}
