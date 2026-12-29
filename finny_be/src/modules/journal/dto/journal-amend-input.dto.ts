import {
  DOCUMENT_NUMBER_MAX_LENGTH,
  IAmendJournalEntryInput,
  IAttachJournalFilesInput,
  ICancelJournalEntryInput,
  IDetachJournalFileInput,
  IJournalAmendCheckQuery,
  IReverseJournalEntryInput,
  IUpdateJournalAttachmentInput,
  JOURNAL_AMEND_REASON_MAX_LENGTH,
  JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH,
  JOURNAL_ATTACHMENT_REASON_MAX_LENGTH,
  JOURNAL_CANCEL_REASON_MAX_LENGTH,
  JOURNAL_REVERSAL_BASIS_MAX_LENGTH,
  TAmendedJournalEntry,
} from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsDefined,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  NullableTextField,
  RequiredTextField,
  ServiceCheckedTextField,
} from '../../../common/dto/form-fields';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';
import {
  DayField,
  JournalAttachmentInputDto,
  JournalEntryInputDto,
} from './journal-entry-input.dto';

/** The files one request may attach or name as the basis of a reversal. */
const FILES_PER_REQUEST_MAX = 20;
const FILE_CATEGORY_MAX_LENGTH = 40;

/** The version of the record as the screen read it. */
export const VersionField = (): PropertyDecorator =>
  applyDecorators(ApiProperty({ type: Number, minimum: 0 }), IsInt(), Min(0));

/** Route 3.1. */
export class JournalAmendCheckQueryDto implements IJournalAmendCheckQuery {
  @ApiProperty({ type: Number, minimum: 0, required: false })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  version?: number;
}

/** Chốt 6a A5: the form of a draft without the document type, its numbering and its number. */
export class AmendedJournalEntryDto
  extends OmitType(JournalEntryInputDto, [
    'documentTypeId',
    'documentNumberSource',
    'documentNumber',
    'expectedDocumentNumber',
  ] as const)
  implements TAmendedJournalEntry {}

export class AmendJournalEntryDto implements IAmendJournalEntryInput {
  @VersionField()
  version!: number;

  /** Blank passes here: the service answers it as `FIELD_REQUIRED`. */
  @RequiredTextField(JOURNAL_AMEND_REASON_MAX_LENGTH)
  reason!: string;

  @ApiProperty({ type: AmendedJournalEntryDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => AmendedJournalEntryDto)
  entry!: AmendedJournalEntryDto;
}

export class CancelJournalEntryDto implements ICancelJournalEntryInput {
  @VersionField()
  version!: number;

  @RequiredTextField(JOURNAL_CANCEL_REASON_MAX_LENGTH)
  reason!: string;
}

export class ReverseJournalEntryDto implements IReverseJournalEntryInput {
  @VersionField()
  version!: number;

  @DayField('The posting date of the reversal')
  postingDate!: string;

  @ServiceCheckedTextField(JOURNAL_REVERSAL_BASIS_MAX_LENGTH)
  reversalBasis!: string;

  @ApiProperty({ type: String, format: 'uuid', isArray: true, maxItems: FILES_PER_REQUEST_MAX })
  @IsArray()
  @ArrayMaxSize(FILES_PER_REQUEST_MAX)
  @IsUUID('all', { each: true })
  basisFileIds!: string[];

  @ApiProperty({ type: String, required: false, maxLength: DOCUMENT_NUMBER_MAX_LENGTH })
  @IsOptional()
  @Transform(trimText)
  @IsString()
  @MaxLength(DOCUMENT_NUMBER_MAX_LENGTH)
  documentNumber?: string;
}

/** A reason a draft does without: `null`, and a blank one counts as none. */
const OptionalReasonField = (): PropertyDecorator =>
  applyDecorators(
    ApiProperty({ type: String, nullable: true, maxLength: JOURNAL_ATTACHMENT_REASON_MAX_LENGTH }),
    Transform(trimTextOrNull),
    ValidateIf((_object: object, value: unknown) => value !== null),
    IsString(),
    MaxLength(JOURNAL_ATTACHMENT_REASON_MAX_LENGTH),
  );

/** A text of a file left out to keep it, `null` to empty it (route 3.10). */
const PatchTextField = (maxLength: number): PropertyDecorator =>
  applyDecorators(
    NullableTextField(maxLength),
    ApiProperty({ type: String, nullable: true, required: false, maxLength }),
    IsOptional(),
  );

export class AttachJournalFilesDto implements IAttachJournalFilesInput {
  @VersionField()
  version!: number;

  @OptionalReasonField()
  reason!: string | null;

  @ApiProperty({ type: JournalAttachmentInputDto, isArray: true, maxItems: FILES_PER_REQUEST_MAX })
  @IsArray()
  @ArrayMaxSize(FILES_PER_REQUEST_MAX)
  @ValidateNested({ each: true })
  @Type(() => JournalAttachmentInputDto)
  files!: JournalAttachmentInputDto[];
}

export class DetachJournalFileDto implements IDetachJournalFileInput {
  @VersionField()
  version!: number;

  @OptionalReasonField()
  reason!: string | null;
}

/** A field left out stays as it is; `null` empties it. */
export class UpdateJournalAttachmentDto implements IUpdateJournalAttachmentInput {
  @VersionField()
  version!: number;

  @PatchTextField(FILE_CATEGORY_MAX_LENGTH)
  fileCategory?: string | null;

  @PatchTextField(JOURNAL_ATTACHMENT_NOTE_MAX_LENGTH)
  note?: string | null;
}
