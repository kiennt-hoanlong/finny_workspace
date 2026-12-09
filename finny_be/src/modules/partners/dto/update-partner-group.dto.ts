import { IUpdatePartnerGroupInput } from '@finny/shared';
import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { CreatePartnerGroupDto } from './create-partner-group.dto';

/** Every field may be left out; none of them takes `null`. */
export class UpdatePartnerGroupDto
  extends PartialType(CreatePartnerGroupDto, { skipNullProperties: false })
  implements IUpdatePartnerGroupInput
{
  @ApiPropertyOptional({
    description: 'An inactive group keeps its partners but takes no new one.',
  })
  @OptionalNotNull()
  @IsBoolean()
  isActive?: boolean;
}
