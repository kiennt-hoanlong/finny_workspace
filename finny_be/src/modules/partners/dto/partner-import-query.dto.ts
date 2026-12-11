import {
  EPartnerImportSource,
  IPartnerImportListQuery,
  IPartnerImportPendingRowQuery,
  IPartnerImportRowQuery,
  PARTNER_IMPORT_REVIEW_RESULTS,
  TPartnerImportReviewResult,
} from '@finny/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsIn, IsOptional, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { parseBooleanFlag } from '../../../common/dto/transforms';

/** Filters of `GET /partner-imports`: newest first. */
export class PartnerImportQueryDto extends PaginationQueryDto implements IPartnerImportListQuery {
  @ApiPropertyOptional({ enum: EPartnerImportSource })
  @IsOptional()
  @IsEnum(EPartnerImportSource)
  source?: EPartnerImportSource;

  @ApiPropertyOptional({
    type: Boolean,
    description: '`true`: only the imports with rows waiting for a choice.',
  })
  @IsOptional()
  @Transform(parseBooleanFlag)
  @IsBoolean()
  hasPending?: boolean;
}

/** Filters of `GET /partner-imports/:id/rows`: by row number. */
export class PartnerImportRowQueryDto extends PaginationQueryDto implements IPartnerImportRowQuery {
  @ApiPropertyOptional({
    enum: PARTNER_IMPORT_REVIEW_RESULTS,
    description: 'Left out: the rows in error, skipped and waiting. Imported rows are not listed.',
  })
  @IsOptional()
  @IsIn(PARTNER_IMPORT_REVIEW_RESULTS)
  result?: TPartnerImportReviewResult;
}

/** Filters of `GET /partner-import-rows/pending`: newest import first, then by row number. */
export class PartnerImportPendingRowQueryDto
  extends PaginationQueryDto
  implements IPartnerImportPendingRowQuery
{
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  importId?: string;

  @ApiPropertyOptional({ enum: EPartnerImportSource })
  @IsOptional()
  @IsEnum(EPartnerImportSource)
  source?: EPartnerImportSource;
}
