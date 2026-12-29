import {
  ECatalogStatus,
  ECatalogStatusFilter,
  EDefaultAccountScope,
  EEntryLineRole,
  EEntrySide,
  ETransactionKind,
  IDefaultAccount,
  IDefaultAccountInput,
  IDefaultAccountListQuery,
  IUpdateDefaultAccountInput,
} from '@finny/shared';
import { ApiProperty, ApiPropertyOptional, IntersectionType } from '@nestjs/swagger';
import { IsIn, IsOptional, IsUUID, ValidateIf } from 'class-validator';
import { ExpectedVersionDto } from '../../../common/dto/expected-version.dto';

/** A field must be sent; `null` says it is empty and skips the checks. */
const isNotNull = (_object: object, value: unknown): boolean => value !== null;

export class DefaultAccountQueryDto implements IDefaultAccountListQuery {
  @ApiPropertyOptional({ enum: EDefaultAccountScope })
  @IsOptional()
  @IsIn(Object.values(EDefaultAccountScope))
  scope?: EDefaultAccountScope;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  voucherTypeId?: string;

  @ApiPropertyOptional({ enum: EEntryLineRole })
  @IsOptional()
  @IsIn(Object.values(EEntryLineRole))
  lineRole?: EEntryLineRole;

  @ApiPropertyOptional({ enum: ECatalogStatusFilter, default: ECatalogStatusFilter.Active })
  @IsOptional()
  @IsIn(Object.values(ECatalogStatusFilter))
  status?: ECatalogStatusFilter;
}

/**
 * "Thêm" and "Sửa" (Bảng 4.12). A company's own row belongs to the working company, so no company
 * is sent (R39). An empty required field is answered with 3b, not as a malformed request.
 */
export class DefaultAccountInputDto implements IDefaultAccountInput {
  @ApiProperty({ enum: EDefaultAccountScope })
  @IsIn(Object.values(EDefaultAccountScope))
  scope!: EDefaultAccountScope;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf(isNotNull)
  @IsUUID()
  voucherTypeId!: string | null;

  @ApiProperty({ enum: ETransactionKind, nullable: true })
  @ValidateIf(isNotNull)
  @IsIn(Object.values(ETransactionKind))
  transactionKind!: ETransactionKind | null;

  @ApiProperty({ enum: EEntryLineRole, nullable: true })
  @ValidateIf(isNotNull)
  @IsIn(Object.values(EEntryLineRole))
  lineRole!: EEntryLineRole | null;

  @ApiProperty({ enum: EEntrySide, nullable: true })
  @ValidateIf(isNotNull)
  @IsIn(Object.values(EEntrySide))
  side!: EEntrySide | null;

  @ApiProperty({ format: 'uuid', nullable: true, type: String })
  @ValidateIf(isNotNull)
  @IsUUID()
  accountId!: string | null;
}

export class UpdateDefaultAccountDto
  extends IntersectionType(DefaultAccountInputDto, ExpectedVersionDto)
  implements IUpdateDefaultAccountInput {}

class CompanyRefResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() name!: string;
}

class CodedRefResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

export class DefaultAccountResponseDto implements IDefaultAccount {
  @ApiProperty() id!: string;
  @ApiProperty({ type: CompanyRefResponseDto, nullable: true })
  company!: { id: string; name: string } | null;

  @ApiProperty({ type: CodedRefResponseDto, nullable: true })
  voucherType!: { id: string; code: string; name: string } | null;

  @ApiProperty({ enum: ETransactionKind, nullable: true })
  transactionKind!: ETransactionKind | null;

  @ApiProperty({ enum: EEntryLineRole }) lineRole!: EEntryLineRole;
  @ApiProperty({ enum: EEntrySide }) side!: EEntrySide;
  @ApiProperty({ type: CodedRefResponseDto }) account!: { id: string; code: string; name: string };
  @ApiProperty({ enum: ECatalogStatus }) status!: ECatalogStatus;
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
