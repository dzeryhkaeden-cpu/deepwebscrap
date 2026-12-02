import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'analyst@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: 'Str0ngPassw0rd!' })
  @IsString()
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ example: '123456', description: 'Code TOTP si la 2FA est activee' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Code TOTP invalide (6 chiffres)' })
  twoFactorCode?: string;
}
