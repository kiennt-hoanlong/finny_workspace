import {
  EDepartmentStatus,
  IDepartment,
  IDepartmentSaved,
  IDepartmentActions,
  IDepartmentFormOptions,
  IDepartmentHead,
  IDepartmentHeadOption,
  IDepartmentTree,
  IDepartmentTreeRow,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class DepartmentHeadResponseDto implements IDepartmentHead {
  @ApiProperty({ format: 'uuid' })
  employeeId!: string;

  @ApiProperty()
  name!: string;
}

export class DepartmentResponseDto implements IDepartment {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiProperty({ type: DepartmentHeadResponseDto, nullable: true })
  head!: DepartmentHeadResponseDto | null;

  @ApiProperty({ enum: EDepartmentStatus })
  status!: EDepartmentStatus;

  @ApiProperty({ description: '"Là Bộ phận Nhân sự" (QT-17 h): at most one a company' })
  isHrDepartment!: boolean;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;
}

export class DepartmentSavedResponseDto extends DepartmentResponseDto implements IDepartmentSaved {
  @ApiProperty({
    description: 'This save set a head without the Manager role, and the administrators were told',
  })
  isHeadWithoutRoleReported!: boolean;
}

export class DepartmentActionsResponseDto implements IDepartmentActions {
  @ApiProperty()
  canEdit!: boolean;

  @ApiProperty()
  canDeactivate!: boolean;

  @ApiProperty()
  canReactivate!: boolean;

  @ApiProperty()
  canDelete!: boolean;
}

export class DepartmentTreeRowResponseDto
  extends DepartmentResponseDto
  implements IDepartmentTreeRow
{
  @ApiProperty({ description: '0 for a department without a parent' })
  depth!: number;

  @ApiProperty({ description: 'Employee records still working there' })
  activeEmployeeCount!: number;

  @ApiProperty({ type: DepartmentActionsResponseDto })
  actions!: DepartmentActionsResponseDto;
}

export class DepartmentTreeResponseDto implements IDepartmentTree {
  @ApiProperty({ type: [DepartmentTreeRowResponseDto], description: 'Depth first, by code' })
  rows!: DepartmentTreeRowResponseDto[];

  @ApiProperty()
  canCreate!: boolean;
}

export class DepartmentHeadOptionResponseDto implements IDepartmentHeadOption {
  @ApiProperty({ format: 'uuid' })
  employeeId!: string;

  @ApiProperty()
  employeeCode!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'Holds the manager role at the working company (3e)' })
  isManager!: boolean;
}

export class DepartmentFormOptionsResponseDto implements IDepartmentFormOptions {
  @ApiProperty({ type: [CodedRefResponseDto] })
  parents!: CodedRefResponseDto[];

  @ApiProperty({ type: [DepartmentHeadOptionResponseDto] })
  heads!: DepartmentHeadOptionResponseDto[];
}
