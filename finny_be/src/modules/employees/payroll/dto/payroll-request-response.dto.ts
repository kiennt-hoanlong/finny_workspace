import {
  EPayrollRequestKind,
  EPayrollRequestStatus,
  IPayrollAccountView,
  IPayrollApproval,
  IPayrollRequestRow,
  IPendingApprovalRow,
  ISubmittedPayrollRequest,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../../common/swagger/coded-ref-response.dto';
import {
  EmployeeRefResponseDto,
  PayrollRequestSummaryResponseDto,
} from '../../dto/employee-response.dto';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

export class PayrollRequestRowResponseDto implements IPayrollRequestRow {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty()
  submittedBy!: string;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  newBank!: CodedRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true, description: 'Masked' })
  newAccountNo!: string | null;

  @ApiProperty({ enum: EPayrollRequestStatus })
  status!: EPayrollRequestStatus;

  @ApiProperty({ type: String, nullable: true })
  decidedBy!: string | null;

  @ApiProperty({ type: String, format: 'date-time', nullable: true })
  decidedAt!: string | null;

  @ApiProperty({ type: String, nullable: true })
  rejectReason!: string | null;

  @ApiProperty({ type: String, nullable: true })
  documentName!: string | null;
}

export class SubmittedPayrollRequestResponseDto implements ISubmittedPayrollRequest {
  @ApiProperty({ type: PayrollRequestSummaryResponseDto })
  request!: PayrollRequestSummaryResponseDto;

  @ApiProperty({ description: 'Đ2d: nobody else could approve, so the director does' })
  isApproverFallback!: boolean;
}

export class PendingApprovalRowResponseDto implements IPendingApprovalRow {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ type: CodedRefResponseDto })
  company!: CodedRefResponseDto;

  @ApiProperty({ type: EmployeeRefResponseDto })
  employee!: EmployeeRefResponseDto;

  @ApiProperty()
  submittedBy!: string;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty()
  daysWaiting!: number;
}

export class PayrollAccountViewResponseDto implements IPayrollAccountView {
  @ApiProperty({ type: CodedRefResponseDto })
  bank!: CodedRefResponseDto;

  @ApiProperty()
  accountNo!: string;

  @ApiProperty()
  holder!: string;
}

export class PayrollApprovalResponseDto implements IPayrollApproval {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ enum: EPayrollRequestStatus })
  status!: EPayrollRequestStatus;

  @ApiProperty({ type: CodedRefResponseDto })
  company!: CodedRefResponseDto;

  @ApiProperty({ type: EmployeeRefResponseDto })
  employee!: EmployeeRefResponseDto;

  @ApiProperty({ type: PayrollAccountViewResponseDto, nullable: true, description: 'Masked' })
  current!: PayrollAccountViewResponseDto | null;

  @ApiProperty({ type: PayrollAccountViewResponseDto, nullable: true, description: 'In full' })
  proposed!: PayrollAccountViewResponseDto | null;

  @ApiProperty({ type: String, nullable: true })
  reason!: string | null;

  @ApiProperty()
  submittedBy!: string;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty()
  documentName!: string;

  @ApiProperty({ type: String, nullable: true })
  inUseBy!: string | null;
}
