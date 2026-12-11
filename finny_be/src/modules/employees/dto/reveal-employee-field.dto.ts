import { EEmployeePersonalField, IRevealEmployeeFieldInput } from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsIn } from 'class-validator';

export class RevealEmployeeFieldDto implements IRevealEmployeeFieldInput {
  @ApiProperty({ enum: EEmployeePersonalField })
  @IsIn(Object.values(EEmployeePersonalField))
  field!: EEmployeePersonalField;
}
