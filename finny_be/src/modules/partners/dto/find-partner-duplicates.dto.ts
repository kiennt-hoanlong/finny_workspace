import { IFindPartnerDuplicatesInput } from '@finny/shared';
import { PickType } from '@nestjs/swagger';
import { CreatePartnerDto } from './create-partner.dto';

/** The fields of the "Thêm đối tác" form that QT-21 b compares, checked as the form saves them. */
export class FindPartnerDuplicatesDto
  extends PickType(CreatePartnerDto, [
    'name',
    'kind',
    'taxCode',
    'identityNo',
    'phone',
    'email',
  ] as const)
  implements IFindPartnerDuplicatesInput {}
