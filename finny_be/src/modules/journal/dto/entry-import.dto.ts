import {
  EEntrySide,
  ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH,
  ENTRY_IMPORT_ROW_CHOICES_MAX,
  ICancelEntryImportInput,
  ICreateEntryImportInput,
  IDeleteEntryImportInput,
  IEntryImportChoices,
  IEntryImportPageQuery,
  IEntryImportRowChoice,
  IPostEntryImportInput,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsHash,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';
import { ServiceCheckedTextField } from '../../../common/dto/form-fields';
import { VersionField } from './journal-amend-input.dto';

/** The first row of a file under its header. */
const FIRST_ROW_NO = 2;

/** A row of the file, as Excel numbers it. One the file does not have is no error: it has no use. */
const RowNoField = (): PropertyDecorator =>
  applyDecorators(ApiProperty({ minimum: FIRST_ROW_NO, example: 3 }), IsInt());

const IdField = (): PropertyDecorator => applyDecorators(ApiProperty({ format: 'uuid' }), IsUUID());

/** Of the file, whatever it has there: a code no row has is no error either. */
const CodeField = (example: string): PropertyDecorator =>
  applyDecorators(ApiProperty({ example }), IsString());

const ChoicesField = (choice: new () => object): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: [choice], maxItems: ENTRY_IMPORT_ROW_CHOICES_MAX }),
    IsArray(),
    ArrayMaxSize(ENTRY_IMPORT_ROW_CHOICES_MAX),
    ValidateNested({ each: true }),
    Type(() => choice),
  );

export class EntryImportMisaChoiceDto {
  @CodeField('333')
  misaAccountCode!: string;

  @IdField()
  accountId!: string;
}

export class EntryImportAccountChoiceDto {
  @CodeField('112')
  accountCode!: string;

  @IdField()
  accountId!: string;
}

export class EntryImportRowChoiceDto implements IEntryImportRowChoice {
  @RowNoField()
  rowNo!: number;

  @ApiProperty({ enum: Object.values(EEntrySide) })
  @IsIn(Object.values(EEntrySide))
  side!: EEntrySide;

  @IdField()
  accountId!: string;
}

export class EntryImportMergeChoiceDto {
  @RowNoField()
  rowNo!: number;

  @IdField()
  journalEntryId!: string;
}

/** The body of `POST /entry-imports/checks/:id/review`: all that was chosen so far. */
export class EntryImportChoicesDto implements IEntryImportChoices {
  @ChoicesField(EntryImportMisaChoiceDto)
  misaAccounts!: EntryImportMisaChoiceDto[];

  @ChoicesField(EntryImportAccountChoiceDto)
  accounts!: EntryImportAccountChoiceDto[];

  @ChoicesField(EntryImportRowChoiceDto)
  rows!: EntryImportRowChoiceDto[];

  @ChoicesField(EntryImportMergeChoiceDto)
  merges!: EntryImportMergeChoiceDto[];

  @ApiProperty({ description: '"Lưu vào bảng tra"' })
  @IsBoolean()
  isLookupSaved!: boolean;
}

/** The body of `POST /entry-imports`. */
export class CreateEntryImportDto implements ICreateEntryImportInput {
  @IdField()
  checkId!: string;

  @ApiProperty({ type: EntryImportChoicesDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => EntryImportChoicesDto)
  choices!: EntryImportChoicesDto;

  @ApiPropertyOptional({ description: 'Of the review the user saw' })
  @IsOptional()
  @IsHash('sha256')
  duplicatesKey?: string;
}

/** The body of `POST /entry-imports/:id/post`: the import as the dialog showed it. */
export class PostEntryImportDto implements IPostEntryImportInput {
  @VersionField()
  version!: number;

  @ApiProperty({ minimum: 1, description: 'The drafts the dialog counted' })
  @IsInt()
  @Min(1)
  draftCount!: number;

  @ApiProperty({ minimum: 0, description: 'The documents of other files in its entries' })
  @IsInt()
  @Min(0)
  takenInCount!: number;
}

/** The body of `DELETE /entry-imports/:id`: the import as the dialog showed it. */
export class DeleteEntryImportDto implements IDeleteEntryImportInput {
  @VersionField()
  version!: number;

  @ApiProperty({ minimum: 0, description: 'The drafts the import had' })
  @IsInt()
  @Min(0)
  draftCount!: number;

  @ApiProperty({ minimum: 0, description: 'The documents of other files told to go with it' })
  @IsInt()
  @Min(0)
  takenInCount!: number;

  @ApiProperty({ minimum: 0, description: 'The entries told to keep the rows of its file' })
  @IsInt()
  @Min(0)
  keptInCount!: number;
}

/** The body of `POST /entry-imports/:id/cancel`. */
export class CancelEntryImportDto extends DeleteEntryImportDto implements ICancelEntryImportInput {
  @ApiProperty({ minimum: 0, description: 'The entries of the import in the books' })
  @IsInt()
  @Min(0)
  postedCount!: number;

  @ServiceCheckedTextField(ENTRY_IMPORT_CANCEL_REASON_MAX_LENGTH)
  reason!: string;
}

export class EntryImportPageQueryDto implements IEntryImportPageQuery {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}
