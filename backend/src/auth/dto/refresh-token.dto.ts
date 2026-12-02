import { ApiProperty } from '@nestjs/swagger';
import { IsString, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @ApiProperty({ description: 'Jeton de rafraichissement emis lors de la connexion' })
  @IsString()
  @MinLength(20)
  refreshToken!: string;
}
