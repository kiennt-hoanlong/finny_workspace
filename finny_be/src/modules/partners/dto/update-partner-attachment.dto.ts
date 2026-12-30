import { IUpdatePartnerAttachmentInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsInstant } from '../../../common/decorators/is-instant.decorator';
import { RecordFileDescriptionDto } from './record-file-description.dto';

/** "Lưu" of a row of "Tệp đính kèm" (FIN-21 UC-05 A3). The file itself never changes. */
export class UpdatePartnerAttachmentDto
  extends RecordFileDescriptionDto
  implements IUpdatePartnerAttachmentInput
{
  @ApiProperty({
    format: 'date-time',
    description:
      'The updatedAt the page read. Someone else saved the row since: 409 RECORD_CHANGED; the ' +
      'caller did: 409 RECORD_CHANGED_BY_YOU, but their own save sent again is answered as saved.',
  })
  @IsInstant()
  expectedUpdatedAt!: string;
}
