import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, MinLength } from 'class-validator';

export class LogoutDto {
  @ApiPropertyOptional({ description: 'Jeton de rafraichissement a revoquer explicitement' })
  @IsOptional()
  @IsString()
  @MinLength(20)
  refreshToken?: string;

  @ApiPropertyOptional({ description: 'Revoque toutes les sessions de l utilisateur', default: false })
  @IsOptional()
  @IsBoolean()
  all?: boolean;
}
