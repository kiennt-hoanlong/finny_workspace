import {
  ECostElement,
  EDocumentRequiredAt,
  EExpenseItemMissing,
  EExpenseItemStatus,
  EExpenseNature,
  EXPENSE_ITEM_CODE_MAX_LENGTH,
  EXPENSE_ITEM_CODE_PATTERN,
  EXPENSE_ITEM_DOCUMENT_MAX_ORDER,
  EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH,
  EXPENSE_ITEM_NAME_MAX_LENGTH,
  IExpenseItem,
  IExpenseItemAccount,
  IExpenseItemDocument,
  ISaveExpenseItemInput,
  IUpdateExpenseItemInput,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { trimText, trimTextOrNull } from '../../../common/dto/transforms';

/** Enough for any real list of documents; it bounds the request. */
const MAX_DOCUMENTS = 50;
const LONG_TEXT_MAX_LENGTH = 4000;

/** A row of Bảng 4.8b. */
export class ExpenseItemDocumentDto implements IExpenseItemDocument {
  @ApiProperty({ maxLength: EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH, example: 'Hợp đồng thuê' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(EXPENSE_ITEM_DOCUMENT_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty()
  @IsBoolean()
  isRequired!: boolean;

  @ApiProperty({ minimum: 0, maximum: EXPENSE_ITEM_DOCUMENT_MAX_ORDER, example: 1 })
  @IsInt()
  @Min(0)
  @Max(EXPENSE_ITEM_DOCUMENT_MAX_ORDER)
  sortOrder!: number;

  @ApiProperty({ enum: EDocumentRequiredAt, nullable: true })
  @IsOptional()
  @IsIn(Object.values(EDocumentRequiredAt))
  requiredAt!: EDocumentRequiredAt | null;
}

/** "Thêm hạng mục" (4.8 bước 2 đến 4, Bảng 4.8a). */
export class SaveExpenseItemDto implements ISaveExpenseItemInput {
  @ApiProperty({ maxLength: EXPENSE_ITEM_CODE_MAX_LENGTH, example: 'VP-THUE' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(EXPENSE_ITEM_CODE_MAX_LENGTH)
  @Matches(EXPENSE_ITEM_CODE_PATTERN)
  code!: string;

  @ApiProperty({ maxLength: EXPENSE_ITEM_NAME_MAX_LENGTH, example: 'Thuê văn phòng' })
  @Transform(trimText)
  @IsString()
  @MinLength(1)
  @MaxLength(EXPENSE_ITEM_NAME_MAX_LENGTH)
  name!: string;

  @ApiProperty({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  parentId!: string | null;

  @ApiProperty({ enum: EExpenseNature })
  @IsIn(Object.values(EExpenseNature))
  nature!: EExpenseNature;

  @ApiProperty({ enum: ECostElement, nullable: true })
  @IsOptional()
  @IsIn(Object.values(ECostElement))
  costElement!: ECostElement | null;

  @ApiProperty({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  suggestedAccountId!: string | null;

  @ApiProperty()
  @IsBoolean()
  isDeductible!: boolean;

  @ApiProperty({ nullable: true, maxLength: LONG_TEXT_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @IsOptional()
  @IsString()
  @MaxLength(LONG_TEXT_MAX_LENGTH)
  legalBasis!: string | null;

  @ApiProperty({ nullable: true, maxLength: LONG_TEXT_MAX_LENGTH })
  @Transform(trimTextOrNull)
  @IsOptional()
  @IsString()
  @MaxLength(LONG_TEXT_MAX_LENGTH)
  deductionCondition!: string | null;

  @ApiProperty({ type: [ExpenseItemDocumentDto] })
  @IsArray()
  @ArrayMaxSize(MAX_DOCUMENTS)
  @ValidateNested({ each: true })
  @Type(() => ExpenseItemDocumentDto)
  documents!: ExpenseItemDocumentDto[];
}

/** "Sửa" (4.8 luồng sửa 1). */
export class UpdateExpenseItemDto extends SaveExpenseItemDto implements IUpdateExpenseItemInput {
  @ApiProperty({ format: 'date-time' })
  @IsDateString()
  expectedUpdatedAt!: string;
}

class ExpenseItemAccountResponseDto implements IExpenseItemAccount {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
}

export class ExpenseItemResponseDto implements IExpenseItem {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiProperty({ nullable: true, type: String }) parentId!: string | null;
  @ApiProperty() level!: number;
  @ApiProperty({ enum: EExpenseNature }) nature!: EExpenseNature;
  @ApiProperty({ enum: ECostElement, nullable: true }) costElement!: ECostElement | null;
  @ApiProperty({ type: ExpenseItemAccountResponseDto, nullable: true })
  suggestedAccount!: IExpenseItemAccount | null;

  @ApiProperty() isDeductible!: boolean;
  @ApiProperty() isSystem!: boolean;
  @ApiProperty({ nullable: true, type: String }) legalBasis!: string | null;
  @ApiProperty({ nullable: true, type: String }) deductionCondition!: string | null;
  @ApiProperty({ enum: EExpenseItemStatus }) status!: EExpenseItemStatus;
  @ApiProperty() isUsed!: boolean;
  @ApiProperty({ enum: EExpenseItemMissing, isArray: true }) missing!: EExpenseItemMissing[];
  @ApiProperty({ type: [ExpenseItemDocumentDto] }) documents!: IExpenseItemDocument[];
  @ApiProperty({ format: 'date-time' }) updatedAt!: string;
}
