import {
  COMPANY_CODE_MAX_LENGTH,
  COMPANY_NAME_MAX_LENGTH,
  COMPANY_SHORT_NAME_MAX_LENGTH,
  ICreateCompanyInput,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean } from 'class-validator';
import {
  NullableIdField,
  NullableTextField,
  RequiredTextField,
} from '../../../common/dto/form-fields';
import { EvidenceFileIdField } from './company-evidence.dto';

/**
 * The Add dialog (FIN-01 Bảng 4.6, as Figma draws it). The currency and the regime are set by the
 * system (QT-13, QT-14) and the chief accountant is chosen later, in the Edit dialog (QT-38 b):
 * a body that carries them is refused. Format, range and uniqueness are
 * answered by the service, every broken field at once.
 */
export class CreateCompanyDto implements ICreateCompanyInput {
  @RequiredTextField(COMPANY_CODE_MAX_LENGTH)
  code!: string;

  @RequiredTextField(COMPANY_NAME_MAX_LENGTH)
  name!: string;

  @NullableTextField(COMPANY_SHORT_NAME_MAX_LENGTH)
  shortName!: string | null;

  @NullableTextField()
  taxCode!: string | null;

  @NullableTextField()
  address!: string | null;

  @NullableIdField('The parent company: an active one')
  parentId!: string | null;

  @NullableTextField()
  ownershipRatio!: string | null;

  @NullableIdField('An active user')
  legalRepresentativeId!: string | null;

  @ApiProperty()
  @IsBoolean()
  isDualRoleAllowed!: boolean;

  @EvidenceFileIdField()
  evidenceFileId?: string | null;
}
