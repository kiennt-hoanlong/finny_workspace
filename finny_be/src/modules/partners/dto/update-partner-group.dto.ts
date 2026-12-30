import { IUpdatePartnerGroupInput } from '@finny/shared';
import { ApiPropertyOptional, IntersectionType, PartialType, PickType } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { ExpectedVersionDto } from '../../../common/dto/expected-version.dto';
import { CreatePartnerGroupDto } from './create-partner-group.dto';

/** The name or the flag may be left out; neither takes `null`. A code sent along is refused. */
export class UpdatePartnerGroupDto
  extends IntersectionType(
    PartialType(PickType(CreatePartnerGroupDto, ['name']), { skipNullProperties: false }),
    ExpectedVersionDto,
  )
  implements IUpdatePartnerGroupInput
{
  @ApiPropertyOptional({
    description: 'An inactive group keeps its partners but takes no new one.',
  })
  @OptionalNotNull()
  @IsBoolean()
  isActive?: boolean;
}
