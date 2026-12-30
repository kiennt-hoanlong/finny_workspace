import { IAttachPartnerFileInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsUUID } from 'class-validator';
import { NullableIdField } from '../../../common/dto/form-fields';
import { RecordFileDescriptionDto } from './record-file-description.dto';

/** "Tải lên" for one file of "Thêm tệp" (FIN-21 UC-05 step 6). */
export class AttachPartnerFileDto
  extends RecordFileDescriptionDto
  implements IAttachPartnerFileInput
{
  @ApiProperty({
    format: 'uuid',
    description: 'What `POST /partners/attachments/upload` answered to the caller',
  })
  @IsUUID()
  storedFileId!: string;

  @NullableIdField(
    '"Dùng tệp đã có": the `duplicateOf` of that upload, attached in place of it; null attaches ' +
      'the upload',
  )
  existingFileId!: string | null;
}
