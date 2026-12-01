import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length, MaxLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'analyst@example.com' })
  @IsEmail()
  @MaxLength(320)
  email!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(128)
  password!: string;

  @ApiProperty({ required: false, description: 'Required only when TOTP is enabled' })
  @IsOptional()
  @IsString()
  @Length(6, 6)
  totp?: string;
}
