import {
  BANK_ACCOUNT_HOLDER_MAX_LENGTH,
  EEmployeeWarning,
  EPayrollRequestKind,
  ISubmitPayrollRequestInput,
  PAYROLL_REQUEST_REASON_MAX_LENGTH,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { NullableIdField, NullableTextField } from '../../../../common/dto/form-fields';

/**
 * How long a number may be as typed, spaces and dashes included: the rule of QT-44.1 is the
 * service's to answer, once they are dropped.
 */
const TYPED_ACCOUNT_NO_MAX_LENGTH = 255;

/** The body of a request (Bảng 4.8b). Missing pieces are answered by the service, all at once. */
export class SubmitPayrollRequestDto implements ISubmitPayrollRequestInput {
  @ApiProperty({ format: 'uuid', description: "A record linked to the caller's own account" })
  @IsUUID()
  employeeId!: string;

  @ApiProperty({ enum: EPayrollRequestKind })
  @IsIn(Object.values(EPayrollRequestKind))
  kind!: EPayrollRequestKind;

  @NullableIdField('A bank of the catalogue; `null` for a removal')
  bankId!: string | null;

  @NullableTextField(TYPED_ACCOUNT_NO_MAX_LENGTH)
  accountNo!: string | null;

  @NullableTextField(BANK_ACCOUNT_HOLDER_MAX_LENGTH)
  holder!: string | null;

  @ApiProperty({ maxLength: PAYROLL_REQUEST_REASON_MAX_LENGTH })
  @IsString()
  @MaxLength(PAYROLL_REQUEST_REASON_MAX_LENGTH)
  reason!: string;

  @ApiProperty({
    type: String,
    format: 'uuid',
    nullable: true,
    description:
      '`storedFileId` of what `POST /me/payroll-documents` answered; `null` without a document (Đ2h)',
  })
  // The frontend of the release before sends an empty text for no document.
  @ValidateIf((_object: object, value: unknown) => value !== null && value !== '')
  @IsUUID()
  documentId!: string | null;

  @ApiProperty({ enum: Object.values(EEmployeeWarning), isArray: true, required: false })
  @IsOptional()
  @IsArray()
  @IsIn(Object.values(EEmployeeWarning), { each: true })
  acknowledged: EEmployeeWarning[] = [];
}
