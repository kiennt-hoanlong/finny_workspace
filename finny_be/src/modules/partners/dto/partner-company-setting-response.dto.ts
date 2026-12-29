import {
  IPartnerAppliedSetting,
  IPartnerCompanySetting,
  IPartnerCompanySettingValues,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { CodedRefResponseDto } from '../../../common/swagger/coded-ref-response.dto';

/** What a company saved for a partner; `null` where it saved nothing. */
export class PartnerCompanySettingValuesDto implements IPartnerCompanySettingValues {
  @ApiProperty({ type: String, nullable: true, example: '1311' })
  receivableAccountCode!: string | null;

  @ApiProperty({ type: String, nullable: true, example: null })
  payableAccountCode!: string | null;

  @ApiProperty({ type: String, nullable: true, example: '500000000', description: 'Đồng' })
  creditLimit!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 45 })
  receivableCreditDays!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: null })
  payableCreditDays!: number | null;
}

/** What applies: the saved values, else 131, 331, the partner's credit days and no limit. */
export class PartnerAppliedSettingDto implements IPartnerAppliedSetting {
  @ApiProperty({ example: '1311' })
  receivableAccountCode!: string;

  @ApiProperty({ example: '331' })
  payableAccountCode!: string;

  @ApiProperty({ type: String, nullable: true, example: '500000000', description: 'Đồng' })
  creditLimit!: string | null;

  @ApiProperty({ type: Number, nullable: true, example: 45 })
  receivableCreditDays!: number | null;

  @ApiProperty({ type: Number, nullable: true, example: null })
  payableCreditDays!: number | null;
}

/** A row of "Thiết lập theo pháp nhân" (UC 4.3 step 2, UC 4.7). */
export class PartnerCompanySettingResponseDto implements IPartnerCompanySetting {
  @ApiProperty({ type: CodedRefResponseDto })
  company!: CodedRefResponseDto;

  @ApiProperty({ description: 'False: the company stopped, and its row only reads.' })
  isCompanyActive!: boolean;

  @ApiProperty({
    type: PartnerCompanySettingValuesDto,
    nullable: true,
    description: 'Null: the company saved nothing, and the row shows "mặc định".',
  })
  saved!: PartnerCompanySettingValuesDto | null;

  @ApiProperty({
    type: String,
    nullable: true,
    format: 'date-time',
    description: 'When the company last saved it; null with saved. A save sends it back.',
  })
  updatedAt!: string | null;

  @ApiProperty({ type: PartnerAppliedSettingDto })
  applied!: PartnerAppliedSettingDto;

  @ApiProperty({
    description:
      '"Sửa": the Update cell at that company, an active company and a partner not merged.',
  })
  canUpdate!: boolean;
}
