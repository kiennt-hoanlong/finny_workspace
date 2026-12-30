import {
  ICreatePartnerImportInput,
  IPartnerImportRowInput,
  PARTNER_IMPORT_CELL_MAX_LENGTH,
  PARTNER_IMPORT_FILE_NAME_MAX_LENGTH,
  PARTNER_IMPORT_MAX_ROWS,
  TPartnerImportCells,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { trimText } from '../../../common/dto/transforms';

/** Excel's last row is 1 048 576, under a header row. */
const EXCEL_LAST_ROW_NUMBER = 1_048_575;

const Cell = (description?: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ maxLength: PARTNER_IMPORT_CELL_MAX_LENGTH, description }),
    IsOptional(),
    IsString(),
    MaxLength(PARTNER_IMPORT_CELL_MAX_LENGTH),
  );

const YES_OR_NO = '"Có" or "Không"; empty is "Không".';

/**
 * A row's cells under the names of the template's columns, as typed: the server reads the types
 * (UC 4.6 step 4a), so a value it cannot take is the row's error, not the request's.
 */
export class PartnerImportCellsDto implements TPartnerImportCells {
  @Cell('Left empty, the partner is given a code (QT-02).')
  code?: string;

  @Cell()
  name?: string;

  @Cell()
  shortName?: string;

  @Cell('"Tổ chức" or "Cá nhân".')
  kind?: string;

  @Cell(YES_OR_NO)
  isForeign?: string;

  @Cell()
  taxCode?: string;

  @Cell(YES_OR_NO)
  isCustomer?: string;

  @Cell(YES_OR_NO)
  isSupplier?: string;

  @Cell()
  address?: string;

  @Cell()
  email?: string;

  @Cell()
  phone?: string;

  @Cell()
  contactName?: string;

  @Cell()
  receivableCreditDays?: string;

  @Cell()
  payableCreditDays?: string;

  @Cell('Số giấy tờ: individuals only.')
  identityNo?: string;

  @Cell('Group codes separated by commas (QT-35 d).')
  groupCodes?: string;

  @Cell()
  note?: string;

  @Cell('The short name of a bank of the catalogue (QT-28 c).')
  bankShortName?: string;

  @Cell()
  bankAccountNo?: string;

  @Cell()
  bankAccountHolder?: string;

  @Cell()
  bankBranch?: string;
}

export class PartnerImportRowDto implements IPartnerImportRowInput {
  @ApiProperty({
    minimum: 1,
    maximum: EXCEL_LAST_ROW_NUMBER,
    description: '1 is the first row under the header row; an empty row keeps its number.',
  })
  @IsInt()
  @Min(1)
  @Max(EXCEL_LAST_ROW_NUMBER)
  rowNumber!: number;

  @ApiProperty({ type: PartnerImportCellsDto })
  @IsObject()
  @ValidateNested()
  @Type(() => PartnerImportCellsDto)
  cells!: PartnerImportCellsDto;
}

export class CreatePartnerImportDto implements ICreatePartnerImportInput {
  @ApiProperty({ maxLength: PARTNER_IMPORT_FILE_NAME_MAX_LENGTH, example: 'DanhBaDoiTac.xlsx' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(PARTNER_IMPORT_FILE_NAME_MAX_LENGTH)
  fileName!: string;

  @ApiProperty({
    type: [PartnerImportRowDto],
    minItems: 1,
    maxItems: PARTNER_IMPORT_MAX_ROWS,
    description: 'Empty rows left out, each row number once.',
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(PARTNER_IMPORT_MAX_ROWS)
  @ValidateNested({ each: true })
  @Type(() => PartnerImportRowDto)
  rows!: PartnerImportRowDto[];
}
