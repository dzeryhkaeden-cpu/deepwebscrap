import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ExtractorRuleType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class ExtractorRuleDto {
  @ApiProperty({ example: 'title', description: 'Nom du champ extrait' })
  @IsString()
  @Matches(/^[a-zA-Z_][a-zA-Z0-9_]{0,63}$/, {
    message: 'Le nom du champ doit etre un identifiant (lettres, chiffres, underscore)',
  })
  field!: string;

  @ApiProperty({ enum: ExtractorRuleType })
  @IsEnum(ExtractorRuleType)
  type!: ExtractorRuleType;

  @ApiProperty({
    example: 'article h2 a',
    description: 'Selecteur CSS, expression XPath ou expression reguliere selon le type',
  })
  @IsString()
  @MaxLength(2000)
  selector!: string;

  @ApiPropertyOptional({ description: 'Selecteur CSS limitant la zone de recherche' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  scope?: string;

  @ApiPropertyOptional({ description: 'Attribut a lire (text, html, href, src, ...)' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  attribute?: string;

  @ApiPropertyOptional({ description: 'Groupe de capture pour une regle REGEX', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(20)
  regexGroup?: number;

  @ApiPropertyOptional({
    description: 'Transformations appliquees dans l ordre : trim, lowercase, number, date, replace...',
    type: [Object],
    example: [{ type: 'trim' }, { type: 'number' }],
  })
  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  transformations?: Array<Record<string, unknown>>;

  @ApiPropertyOptional({
    description: 'Validation : { type, minLength, maxLength, pattern, min, max, enum }',
    type: Object,
  })
  @IsOptional()
  @IsObject()
  validation?: Record<string, unknown>;

  @ApiPropertyOptional({ description: 'Champ obligatoire : l enregistrement est rejete sinon' })
  @IsOptional()
  @IsBoolean()
  isRequired?: boolean;

  @ApiPropertyOptional({ description: 'Valeur par defaut si aucun element ne correspond' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  defaultValue?: string;

  @ApiPropertyOptional({ description: 'Extraire plusieurs valeurs (tableau)' })
  @IsOptional()
  @IsBoolean()
  isMultiple?: boolean;

  @ApiPropertyOptional({ description: 'Ordre d evaluation', default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  order?: number;
}
