import {
  EEmployeePersonalField,
  EEmployeeStatus,
  EPayrollConfirmerRole,
  EPayrollRequestHint,
  EPayrollRequestKind,
  IEmployeeActions,
  IEmployeeDetail,
  IEmployeeFormOptions,
  IEmployeeListActions,
  IEmployeeListRow,
  IEmployeeRef,
  IPayrollAccount,
  IPayrollRequestSummary,
  IRehireRecorded,
  IResignationRecorded,
  IRevealedEmployeeField,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class EmployeeRefResponseDto implements IEmployeeRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class EmployeeListRowResponseDto implements IEmployeeListRow {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty()
  departmentName!: string;

  @ApiProperty({ type: String, nullable: true })
  jobTitle!: string | null;

  @ApiProperty({ type: EmployeeRefResponseDto, nullable: true })
  manager!: EmployeeRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true })
  userEmail!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  resignationDate!: string | null;

  @ApiProperty({ enum: EEmployeeStatus })
  status!: EEmployeeStatus;
}

export class EmployeeListActionsResponseDto implements IEmployeeListActions {
  @ApiProperty()
  canCreate!: boolean;
}

export class EmployeeActionsResponseDto implements IEmployeeActions {
  @ApiProperty()
  canEdit!: boolean;

  @ApiProperty()
  canDelete!: boolean;

  @ApiProperty()
  canRecordResignation!: boolean;

  @ApiProperty()
  canChangeResignation!: boolean;

  @ApiProperty()
  canRehire!: boolean;

  @ApiProperty()
  canChangeRehire!: boolean;

  @ApiProperty()
  canReveal!: boolean;

  @ApiProperty()
  canOpenDocuments!: boolean;
}

export class PayrollAccountResponseDto implements IPayrollAccount {
  @ApiProperty({ type: CodedRefResponseDto })
  bank!: CodedRefResponseDto;

  @ApiProperty({ description: 'Masked: the last four digits only' })
  accountNo!: string;

  @ApiProperty()
  holder!: string;
}

export class PayrollRequestSummaryResponseDto implements IPayrollRequestSummary {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty()
  submittedBy!: string;

  @ApiProperty({
    enum: EPayrollConfirmerRole,
    nullable: true,
    description: 'Empty: sent before TASK-1353; the substitute of QT-44.9 c decides it',
  })
  confirmerRole!: EPayrollConfirmerRole | null;
}

class LinkedUserResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ type: String, nullable: true })
  phone!: string | null;

  @ApiProperty()
  isLocked!: boolean;
}

export class EmployeeDetailResponseDto implements IEmployeeDetail {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ format: 'uuid' })
  companyId!: string;

  @ApiProperty()
  companyName!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  fullName!: string;

  @ApiProperty({ type: LinkedUserResponseDto, nullable: true })
  user!: LinkedUserResponseDto | null;

  @ApiProperty({ type: CodedRefResponseDto })
  department!: CodedRefResponseDto;

  @ApiProperty({ type: String, nullable: true })
  jobTitle!: string | null;

  @ApiProperty({ type: EmployeeRefResponseDto, nullable: true })
  manager!: EmployeeRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  citizenId!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  personalTaxCode!: string | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  socialInsuranceNo!: string | null;

  @ApiProperty({ type: PayrollAccountResponseDto, nullable: true })
  payrollAccount!: PayrollAccountResponseDto | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  payrollAccountChangedAt!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  hireDate!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  resignationDate!: string | null;

  @ApiProperty({ type: String, format: 'date', nullable: true })
  rehireDate!: string | null;

  @ApiProperty({ enum: EEmployeeStatus })
  status!: EEmployeeStatus;

  @ApiProperty()
  isErased!: boolean;

  @ApiProperty({ type: PayrollRequestSummaryResponseDto, nullable: true })
  pendingRequest!: PayrollRequestSummaryResponseDto | null;

  @ApiProperty({
    enum: EPayrollRequestHint,
    nullable: true,
    description: '2b: why the owner cannot send a payroll account request',
  })
  payrollRequestHint!: EPayrollRequestHint | null;

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: EmployeeActionsResponseDto })
  actions!: EmployeeActionsResponseDto;
}

export class RevealedEmployeeFieldResponseDto implements IRevealedEmployeeField {
  @ApiProperty({ enum: EEmployeePersonalField })
  field!: EEmployeePersonalField;

  @ApiProperty({ description: 'The full number' })
  value!: string;
}

class EmployeeUserOptionResponseDto {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;
}

export class EmployeeFormOptionsResponseDto implements IEmployeeFormOptions {
  @ApiProperty({ type: [CodedRefResponseDto] })
  departments!: CodedRefResponseDto[];

  @ApiProperty({ type: [EmployeeRefResponseDto] })
  managers!: EmployeeRefResponseDto[];

  @ApiProperty({ type: [EmployeeUserOptionResponseDto] })
  users!: EmployeeUserOptionResponseDto[];

  @ApiProperty({ type: [CodedRefResponseDto] })
  banks!: CodedRefResponseDto[];
}

export class RehireRecordedResponseDto
  extends EmployeeDetailResponseDto
  implements IRehireRecorded
{
  @ApiProperty({ description: 'An administrator was sent the notice of a mistaken date' })
  isAdministratorTold!: boolean;
}

export class ResignationRecordedResponseDto implements IResignationRecorded {
  @ApiProperty({ type: EmployeeDetailResponseDto })
  employee!: EmployeeDetailResponseDto;

  @ApiProperty({ type: [String], description: 'Departments the person heads' })
  headOf!: string[];
}
