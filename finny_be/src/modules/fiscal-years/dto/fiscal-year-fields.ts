import { TAX_NOTICE_NO_MAX_LENGTH } from '@finny/shared';
import { applyDecorators } from '@nestjs/common';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { OptionalNotNull } from '../../../common/decorators/optional-not-null.decorator';
import { trimTextOrNull } from '../../../common/dto/transforms';

const CALENDAR_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A calendar day that exists, `yyyy-mm-dd`, with no time. */
export const IsCalendarDay = (): PropertyDecorator =>
  applyDecorators(Matches(CALENDAR_DAY_PATTERN), IsISO8601({ strict: true }));

/** Like `IsCalendarDay`; left out or `null` is "no date". */
const NullableCalendarDay = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: String, format: 'date', nullable: true, description }),
    IsOptional(),
    IsCalendarDay(),
  );

const NullableFileId = (description: string): PropertyDecorator =>
  applyDecorators(
    ApiPropertyOptional({ type: String, format: 'uuid', nullable: true, description }),
    IsOptional(),
    IsUUID(),
  );

/** Bảng 4.3 rows 7 to 12: the fields the two forms of a fiscal year share. */
export class FiscalYearOptionalFieldsDto {
  @ApiPropertyOptional({
    format: 'date',
    description: 'First year only, and another period than the first for the chief accountant only',
  })
  @OptionalNotNull()
  @IsCalendarDay()
  firstPeriodStart?: string;

  @ApiPropertyOptional({ type: String, nullable: true, maxLength: TAX_NOTICE_NO_MAX_LENGTH })
  @IsOptional()
  @Transform(trimTextOrNull)
  @IsString()
  @MaxLength(TAX_NOTICE_NO_MAX_LENGTH)
  taxNoticeNo?: string | null;

  @NullableCalendarDay('Ngày thông báo')
  taxNoticeDate?: string | null;

  @NullableFileId(
    'A file the caller uploaded with POST /fiscal-years/attachments/upload; `null` takes it off',
  )
  taxNoticeFileId?: string | null;

  @NullableCalendarDay('After the end of the year, not in the future; never cleared once filled')
  fsIssuedOn?: string | null;

  @NullableFileId('The statements filed, sent with the issue date')
  fsFileId?: string | null;

  @ApiPropertyOptional({ description: '5d, 5e1: "Mở năm" was pressed on the question' })
  @OptionalNotNull()
  @IsBoolean()
  isUnusualFirstYearConfirmed?: boolean;
}
