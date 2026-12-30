import {
  EPayrollConfirmerRole,
  EPayrollRequestKind,
  EPayrollRequestStatus,
  IApproverStatus,
  IPayrollAccountView,
  IPayrollApproval,
  IPayrollConfirmer,
  IPayrollRequestRow,
  IPendingApprovalCompany,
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

  @ApiProperty({ description: 'QT-44.2 g: the caller may open the document, and it is still kept' })
  canOpenDocument!: boolean;

  @ApiProperty({ description: 'QT-44.2 f: labelled "Thiếu tệp"' })
  isMissingFile!: boolean;
}

export class PayrollConfirmerResponseDto implements IPayrollConfirmer {
  @ApiProperty({ enum: EPayrollConfirmerRole })
  role!: EPayrollConfirmerRole;

  @ApiProperty({ description: 'The company the role is held at' })
  companyName!: string;

  @ApiProperty({ description: "Held at another company than the record's (Đ2d)" })
  isOtherCompany!: boolean;
}

export class SubmittedPayrollRequestResponseDto implements ISubmittedPayrollRequest {
  @ApiProperty({ type: PayrollRequestSummaryResponseDto })
  request!: PayrollRequestSummaryResponseDto;

  @ApiProperty({
    type: PayrollConfirmerResponseDto,
    nullable: true,
    description: 'Empty: nobody may confirm for now (QT-44.5 h)',
  })
  confirmer!: PayrollConfirmerResponseDto | null;
}

export class ApproverStatusResponseDto implements IApproverStatus {
  @ApiProperty({ description: 'The account menu shows "Đề nghị chờ tôi duyệt"' })
  showsPendingApprovals!: boolean;
}

export class PendingApprovalCompanyResponseDto
  extends CodedRefResponseDto
  implements IPendingApprovalCompany
{
  @ApiProperty({
    description: 'While false, nobody decides or withdraws the request (QT-16.2 b).',
  })
  isActive!: boolean;
}

export class PendingApprovalRowResponseDto implements IPendingApprovalRow {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  kind!: EPayrollRequestKind;

  @ApiProperty({ type: PendingApprovalCompanyResponseDto })
  company!: PendingApprovalCompanyResponseDto;

  @ApiProperty({ type: EmployeeRefResponseDto })
  employee!: EmployeeRefResponseDto;

  @ApiProperty()
  submittedBy!: string;

  @ApiProperty({ format: 'date-time' })
  submittedAt!: string;

  @ApiProperty()
  daysWaiting!: number;

  @ApiProperty({ description: 'QT-44.2 f: labelled "Thiếu tệp"' })
  isMissingFile!: boolean;
}

export class PayrollAccountViewResponseDto implements IPayrollAccountView {
  @ApiProperty({ type: CodedRefResponseDto })
  bank!: CodedRefResponseDto;

  @ApiProperty()
  accountNo!: string;

  @ApiProperty()
  holder!: string;
}

class PayrollAccountUserResponseDto {
  @ApiProperty()
  code!: string;

  @ApiProperty()
  companyName!: string;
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

  @ApiProperty({ description: 'Empty without a bank document' })
  documentName!: string;

  @ApiProperty({ description: 'QT-44.7a a: labelled "Thiếu tệp", and still to confirm' })
  isMissingFile!: boolean;

  @ApiProperty({
    type: PayrollAccountUserResponseDto,
    nullable: true,
    description: 'QT-44.7b a: the record of another person the new number pays',
  })
  inUseBy!: PayrollAccountUserResponseDto | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      'QT-44.7b f: when the account linked to the record was last changed or removed, in the last 90 days',
  })
  linkChangedAt!: string | null;

  @ApiProperty({
    type: String,
    format: 'date-time',
    nullable: true,
    description:
      "QT-44.7b e: when someone else last changed the email of the sender's account, in the 90 days before the request",
  })
  senderEmailChangedAt!: string | null;

  @ApiProperty({ description: 'D3g: only "Từ chối" is left' })
  isOwnerLocked!: boolean;
}
