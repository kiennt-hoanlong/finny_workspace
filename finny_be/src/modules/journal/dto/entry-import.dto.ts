import {
  EEntrySide,
  ENTRY_IMPORT_ROW_CHOICES_MAX,
  IEntryImportChoices,
  IEntryImportRowChoice,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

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
}
