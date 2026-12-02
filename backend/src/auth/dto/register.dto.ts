import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'analyst@example.com', maxLength: 255 })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({}, { message: 'Adresse email invalide' })
  @MaxLength(255)
  email!: string;

  @ApiProperty({
    example: 'Str0ngPassw0rd!',
    minLength: 10,
    maxLength: 128,
    description: 'Au moins une minuscule, une majuscule et un chiffre',
  })
  @IsString()
  @MinLength(10, { message: 'Le mot de passe doit contenir au moins 10 caracteres' })
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/, {
    message: 'Le mot de passe doit contenir une minuscule, une majuscule et un chiffre',
  })
  password!: string;

  @ApiPropertyOptional({ example: 'Jean Dupont', maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;
}
