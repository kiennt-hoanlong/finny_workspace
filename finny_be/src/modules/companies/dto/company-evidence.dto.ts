import { IAddCompanyEvidenceInput } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsUUID } from 'class-validator';

const DESCRIPTION = 'The `storedFileId` of `POST /companies/attachments/upload`';

/** The evidence file a company form carries: none when left out or `null` (S1f). */
export const EvidenceFileIdField = (): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({
      type: String,
      format: 'uuid',
      nullable: true,
      description: `${DESCRIPTION}; only with dual roles allowed`,
    }),
    IsOptional(),
    IsUUID(),
  );

/** "Tải tệp căn cứ" on the company page (UC 4.6, edit flow, step 3). */
export class AddCompanyEvidenceDto implements IAddCompanyEvidenceInput {
  @ApiProperty({ format: 'uuid', description: DESCRIPTION })
  @IsUUID()
  evidenceFileId!: string;
}
