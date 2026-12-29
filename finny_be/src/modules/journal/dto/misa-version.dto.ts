import { IEditMisaEntryInput, IMisaEntryRead, TMisaEntryInput } from '@finny/shared';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDefined, ValidateNested } from 'class-validator';
import { VersionField } from './journal-amend-input.dto';
import { JournalEntryInputDto } from './journal-entry-input.dto';

/** The entry as the page read it: "Giữ bản đã sửa", "Lấy theo version gốc" send nothing else. */
export class MisaEntryReadDto implements IMisaEntryRead {
  @VersionField()
  version!: number;

  @VersionField()
  originalChanges!: number;
}

/** The form of a draft without what a sequence, a sample entry or the cash lines are about. */
export class MisaEntryInputDto
  extends OmitType(JournalEntryInputDto, [
    'exchangeRate',
    'documentNumberSource',
    'expectedDocumentNumber',
    'templateId',
    'cashFlowOverrides',
  ] as const)
  implements TMisaEntryInput {}

export class EditMisaEntryDto extends MisaEntryReadDto implements IEditMisaEntryInput {
  @ApiProperty({ type: MisaEntryInputDto })
  @IsDefined()
  @ValidateNested()
  @Type(() => MisaEntryInputDto)
  entry!: MisaEntryInputDto;
}
