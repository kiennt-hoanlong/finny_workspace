import { EFileRecordKind, ERecordFileCategory, IFileRecords, TFileRecord } from '@finny/shared';
import { ApiExtraModels, ApiProperty, ApiPropertyOptions, getSchemaPath } from '@nestjs/swagger';
import {
  IPartnerAttachmentView,
  IPartnerFileDuplicateView,
  IUploadedPartnerFileView,
} from '../partner-attachment.view';
import { UserRefResponseDto } from './user-ref-response.dto';

/** A row of "Tệp đính kèm". */
export class PartnerAttachmentResponseDto implements IPartnerAttachmentView {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'HopDongKhung-MinhAn.pdf' })
  fileName!: string;

  @ApiProperty({ example: 1_258_291 })
  sizeBytes!: number;

  @ApiProperty({ enum: ERecordFileCategory, nullable: true })
  category!: ERecordFileCategory | null;

  @ApiProperty({ type: String, nullable: true })
  note!: string | null;

  @ApiProperty({
    type: UserRefResponseDto,
    description: 'Of the file, wherever else it is attached',
  })
  uploadedBy!: UserRefResponseDto;

  @ApiProperty({ type: String, format: 'date-time' })
  uploadedAt!: Date;

  @ApiProperty({ description: 'The records that hold the file, this partner among them' })
  recordCount!: number;

  @ApiProperty({ type: String, format: 'date-time' })
  updatedAt!: Date;
}

class FilePartnerResponseDto {
  @ApiProperty({ enum: [EFileRecordKind.Partner] })
  kind!: typeof EFileRecordKind.Partner;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ example: 'DT00125' })
  code!: string;

  @ApiProperty({ example: 'Công ty TNHH Vật tư Minh An' })
  name!: string;
}

class FileJournalEntryResponseDto {
  @ApiProperty({ enum: [EFileRecordKind.JournalEntry] })
  kind!: typeof EFileRecordKind.JournalEntry;

  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({
    type: String,
    nullable: true,
    example: 'BT-2027-00012',
    description: 'Null on a draft the system is to number',
  })
  number!: string | null;

  @ApiProperty({ format: 'date' })
  postingDate!: string;

  @ApiProperty({ example: 'Hoàn Long' })
  companyName!: string;
}

const RECORDS: ApiPropertyOptions = {
  type: 'array',
  items: {
    oneOf: [
      { $ref: getSchemaPath(FilePartnerResponseDto) },
      { $ref: getSchemaPath(FileJournalEntryResponseDto) },
    ],
  },
  description: 'Those the caller may view',
};

/** "Đang gắn với N bản ghi", opened. */
@ApiExtraModels(FilePartnerResponseDto, FileJournalEntryResponseDto)
export class FileRecordsResponseDto implements IFileRecords {
  @ApiProperty(RECORDS)
  records!: TFileRecord[];

  @ApiProperty({ description: 'The records the caller may not view' })
  hiddenCount!: number;
}

@ApiExtraModels(FilePartnerResponseDto, FileJournalEntryResponseDto)
class PartnerFileDuplicateResponseDto implements IPartnerFileDuplicateView {
  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty({ type: String, format: 'date-time' })
  uploadedAt!: Date;

  @ApiProperty(RECORDS)
  records!: TFileRecord[];
}

/** The answer of the upload route of the partners. */
export class UploadedPartnerFileResponseDto implements IUploadedPartnerFileView {
  @ApiProperty({ format: 'uuid' })
  storedFileId!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  byteSize!: number;

  @ApiProperty({
    type: PartnerFileDuplicateResponseDto,
    nullable: true,
    description: 'A file of the same content that a voucher or a partner took already',
  })
  duplicateOf!: PartnerFileDuplicateResponseDto | null;
}
