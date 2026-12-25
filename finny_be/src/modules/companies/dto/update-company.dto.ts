import {
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_SHORT_NAME_MAX_LENGTH,
  IUpdateCompanyInput,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsISO8601 } from 'class-validator';
import {
  NullableIdField,
  NullableTextField,
  RequiredTextField,
} from '../../../common/dto/form-fields';
import { EvidenceFileIdField } from './company-evidence.dto';

/**
 * The Edit dialog. The code, the currency and the regime never change (QT-12 a, QT-13, QT-14):
 * a body that carries them is refused. Only the fields whose value changed are checked.
 */
export class UpdateCompanyDto implements IUpdateCompanyInput {
  @RequiredTextField(COMPANY_NAME_MAX_LENGTH)
  name!: string;

  @NullableTextField(COMPANY_SHORT_NAME_MAX_LENGTH)
  shortName!: string | null;

  @NullableTextField()
  taxCode!: string | null;

  @NullableTextField()
  address!: string | null;

  @NullableIdField('`null` for the root company, required for any other')
  parentId!: string | null;

  @NullableTextField()
  ownershipRatio!: string | null;

  @NullableIdField('An active user holding the chief accountant role at this company')
  chiefAccountantId!: string | null;

  @NullableIdField('An active user')
  legalRepresentativeId!: string | null;

  @ApiProperty()
  @IsBoolean()
  isDualRoleAllowed!: boolean;

  @EvidenceFileIdField()
  evidenceFileId?: string | null;

  @ApiProperty({
    format: 'date-time',
    description: '`updatedAt` of the company the form was opened with: a newer one is refused',
  })
  @IsISO8601({ strict: true })
  updatedAt!: string;
}
