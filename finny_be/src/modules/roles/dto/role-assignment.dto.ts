import { ECompanyRole, IAssignRolesInput, IRemoveRoleInput } from '@finny/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
} from 'class-validator';
import { parseBooleanFlag } from '../../../common/dto/transforms';

/** One save of the "Gán vai trò" dialog (FIN-01 UC 4.9, step 4). */
export class AssignRolesDto implements IAssignRolesInput {
  @ApiProperty({ enum: ECompanyRole, isArray: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(ECompanyRole, { each: true })
  roles!: ECompanyRole[];

  @ApiPropertyOptional({
    enum: ECompanyRole,
    isArray: true,
    description: 'The roles held at the company when the page was read; may be empty',
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsEnum(ECompanyRole, { each: true })
  expectedRoles?: ECompanyRole[];

  @ApiPropertyOptional({ description: 'The caller answered "Vẫn gán" to the question of 3d, 3g' })
  @IsOptional()
  @IsBoolean()
  isDualRoleConfirmed?: boolean;
}

/** `DELETE /users/:id/company-roles/:companyId/:role` (removal flow of UC 4.9). */
export class RemoveRoleQueryDto implements IRemoveRoleInput {
  @ApiPropertyOptional({
    enum: ECompanyRole,
    isArray: true,
    description: 'The roles held at the company when the page was read, the one removed included',
  })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? [value] : value))
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsEnum(ECompanyRole, { each: true })
  expectedRoles?: ECompanyRole[];

  @ApiPropertyOptional({ description: 'The caller answered "Vẫn gỡ" to the question of G2d' })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  isDepartmentHeadConfirmed?: boolean;
}
