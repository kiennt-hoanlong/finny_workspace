import { IUpdateMisaAccountInput } from '@finny/shared';
import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Allow, IsDateString, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { ISeededFields, namesSeededField } from '../misa-account.rules';

/** A request on a seeded field is refused for that, whatever else it lacks (QT-93 h). */
const isAboutTheAccount = (dto: ISeededFields): boolean => !namesSeededField(dto);

/** "Sửa" (UC 4.6 bước 3): the Finny account of a row, nothing else. */
export class UpdateMisaAccountDto implements IUpdateMisaAccountInput, ISeededFields {
  @ApiProperty({ format: 'uuid', nullable: true, description: 'Empty is refused (3b)' })
  @ValidateIf(isAboutTheAccount)
  @IsOptional()
  @IsUUID()
  finnyAccountId!: string | null;

  @ApiProperty({ format: 'date-time', description: 'The `updatedAt` the form read' })
  @ValidateIf(isAboutTheAccount)
  @IsDateString()
  expectedUpdatedAt!: string;

  // QT-27 b: let through here only to be refused with the code of QT-93 h.
  @ApiHideProperty()
  @Allow()
  code?: unknown;

  @ApiHideProperty()
  @Allow()
  name?: unknown;

  @ApiHideProperty()
  @Allow()
  status?: unknown;
}
