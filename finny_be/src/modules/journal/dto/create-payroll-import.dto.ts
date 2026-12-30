import { EPayrollImportAccount, SALARY_MONTH_PATTERN } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, Matches, ValidateIf } from 'class-validator';

/**
 * '' for a box left empty, which the service names among everything the form lacks; left out by the
 * form of the release before, which has no such box.
 */
const AccountBoxField = (): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ format: 'uuid' }),
    ValidateIf((_object: object, value: unknown) => value !== undefined && value !== ''),
    IsUUID(),
  );

/** The fields sent beside the file of route 8.3. */
export class CreatePayrollImportDto implements Partial<Record<EPayrollImportAccount, string>> {
  @ApiProperty({ example: '2025-07' })
  @Matches(SALARY_MONTH_PATTERN)
  salaryMonth!: string;

  @AccountBoxField()
  payableAccountId?: string;

  @AccountBoxField()
  socialInsuranceAccountId?: string;

  @AccountBoxField()
  healthInsuranceAccountId?: string;

  @AccountBoxField()
  unemploymentInsuranceAccountId?: string;

  @AccountBoxField()
  unionFeeAccountId?: string;

  @AccountBoxField()
  incomeTaxAccountId?: string;

  @AccountBoxField()
  advanceAccountId?: string;

  @AccountBoxField()
  otherReceivableAccountId?: string;
}
