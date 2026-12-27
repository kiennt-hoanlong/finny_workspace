import { DEPARTMENT_NAME_MAX_LENGTH, IUpdateDepartmentInput } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsISO8601, IsOptional } from 'class-validator';
import { NullableIdField, RequiredTextField } from '../../../common/dto/form-fields';

/** The code and the company never change (QT-17 a, b): a body that carries them is refused. */
export class UpdateDepartmentDto implements IUpdateDepartmentInput {
  @RequiredTextField(DEPARTMENT_NAME_MAX_LENGTH)
  name!: string;

  @NullableIdField('An active department of the company, not this one nor one below it')
  parentId!: string | null;

  @NullableIdField('The working employee record of the head at the working company')
  headEmployeeId!: string | null;

  @ApiPropertyOptional({
    description: '"Là Bộ phận Nhân sự" (QT-17 h). Left out, the mark stays as it is',
  })
  @IsOptional()
  @IsBoolean()
  isHrDepartment?: boolean;

  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the row the form was opened with: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
