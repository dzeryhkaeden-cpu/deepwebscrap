import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class TotpCodeDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Code TOTP invalide (6 chiffres)' })
  code!: string;
}

export class DisableTwoFactorDto extends TotpCodeDto {
  @ApiProperty({ description: 'Mot de passe du compte' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;
}
