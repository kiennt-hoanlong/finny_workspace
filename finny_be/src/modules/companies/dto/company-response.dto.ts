import {
  COMPANY_CURRENCY,
  EAccountingRegime,
  ECompanyStatus,
  ICompanyActions,
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  IDualRoleEvidence,
  IPersonOption,
  IPersonRef,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

// The interfaces of @finny/shared as classes, so Swagger can describe them.

const DUAL_ROLE_HOLDER_COUNT =
  'People holding here a pair of roles only dual roles allow (QT-36a); 0 when not allowed';

export class CompanyListItemResponseDto implements ICompanyListItem {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  taxCode!: string | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  parent!: CodedRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true, example: '92.00' })
  ownershipRatio!: string | null;

  @ApiProperty()
  isDualRoleAllowed!: boolean;

  @ApiProperty({ description: DUAL_ROLE_HOLDER_COUNT })
  dualRoleHolderCount!: number;

  @ApiProperty({ description: 'Dual roles allowed and no evidence file stored (QT-36c a)' })
  isEvidenceMissing!: boolean;

  @ApiProperty({ enum: ECompanyStatus })
  status!: ECompanyStatus;
}

export class CompanyListActionsResponseDto implements ICompanyListActions {
  @ApiProperty()
  canCreate!: boolean;
}

export class CompanyActionsResponseDto implements ICompanyActions {
  @ApiProperty()
  canEdit!: boolean;

  @ApiProperty()
  canUploadEvidence!: boolean;

  @ApiProperty()
  canDeactivate!: boolean;

  @ApiProperty()
  canReactivate!: boolean;
}

export class DualRoleEvidenceResponseDto implements IDualRoleEvidence {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  fileName!: string;

  @ApiProperty()
  sizeBytes!: number;

  @ApiProperty({ format: 'date-time' })
  uploadedAt!: string;

  @ApiProperty()
  uploadedByName!: string;

  @ApiProperty({ description: 'The newest file: the one in use' })
  isCurrent!: boolean;
}

export class PersonRefResponseDto implements IPersonRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;
}

export class CompanyDetailResponseDto implements ICompanyDetail {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ type: String, nullable: true })
  shortName!: string | null;

  @ApiProperty({ type: String, nullable: true })
  taxCode!: string | null;

  @ApiProperty({ type: String, nullable: true })
  address!: string | null;

  @ApiProperty({ description: 'The company without a parent' })
  isRoot!: boolean;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  parent!: CodedRefResponseDto | null;

  @ApiProperty({ type: String, nullable: true, example: '92.00' })
  ownershipRatio!: string | null;

  @ApiProperty({ enum: [COMPANY_CURRENCY] })
  currency!: typeof COMPANY_CURRENCY;

  @ApiProperty({ enum: EAccountingRegime })
  accountingRegime!: EAccountingRegime;

  @ApiProperty({ type: PersonRefResponseDto, nullable: true })
  chiefAccountant!: PersonRefResponseDto | null;

  @ApiProperty({ type: PersonRefResponseDto, nullable: true })
  legalRepresentative!: PersonRefResponseDto | null;

  @ApiProperty()
  isDualRoleAllowed!: boolean;

  @ApiProperty({ description: DUAL_ROLE_HOLDER_COUNT })
  dualRoleHolderCount!: number;

  @ApiProperty({ enum: ECompanyStatus })
  status!: ECompanyStatus;

  @ApiProperty({ type: [DualRoleEvidenceResponseDto], description: 'Newest first' })
  evidences!: DualRoleEvidenceResponseDto[];

  @ApiProperty({ format: 'date-time' })
  updatedAt!: string;

  @ApiProperty({ type: CompanyActionsResponseDto })
  actions!: CompanyActionsResponseDto;
}

export class PersonOptionResponseDto implements IPersonOption {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ description: 'Only the person the field names now can be locked' })
  isLocked!: boolean;
}

export class CompanyCreateOptionsResponseDto implements ICompanyCreateOptions {
  @ApiProperty({ type: [CodedRefResponseDto] })
  parentCompanies!: CodedRefResponseDto[];

  @ApiProperty({ type: [PersonOptionResponseDto], description: 'Active users' })
  legalRepresentatives!: PersonOptionResponseDto[];
}

export class CompanyEditOptionsResponseDto implements ICompanyEditOptions {
  @ApiProperty({ type: [CodedRefResponseDto] })
  parentCompanies!: CodedRefResponseDto[];

  @ApiProperty({ type: [PersonOptionResponseDto] })
  chiefAccountants!: PersonOptionResponseDto[];

  @ApiProperty({ type: [PersonOptionResponseDto] })
  legalRepresentatives!: PersonOptionResponseDto[];
}

export class CompanyDeactivationPreviewResponseDto implements ICompanyDeactivationPreview {
  @ApiProperty({ description: 'Sessions working in the company now, all ended by deactivating it' })
  openSessionCount!: number;

  @ApiProperty({
    type: [String],
    description: 'Periods that ended before today and are not locked, as YYYY-MM, oldest first',
  })
  openPeriods!: string[];
}
