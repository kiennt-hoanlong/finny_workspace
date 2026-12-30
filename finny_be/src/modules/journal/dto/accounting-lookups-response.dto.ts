import {
  ECashSourceKind,
  IAccountingLookups,
  IBookFilterLookups,
  IBookFilterOption,
  ICashFlowIndicatorLookup,
  ICashSourceLookup,
  ICodedRef,
  ICurrencyLookup,
  IEmployeeLookup,
  IExpenseItemLookup,
  IProjectLookup,
  IProjectSubItemLookup,
} from '@finny/shared';
import { ApiProperty } from '@nestjs/swagger';
import { UserRefResponseDto } from '../../partners/dto/user-ref-response.dto';

export class AccountingCodedRefDto implements ICodedRef {
  @ApiProperty({ format: 'uuid' })
  id!: string;

  @ApiProperty()
  code!: string;

  @ApiProperty()
  name!: string;
}

export class CurrencyLookupDto implements ICurrencyLookup {
  @ApiProperty({ example: 'USD' })
  code!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ example: 2 })
  decimals!: number;

  @ApiProperty()
  isBase!: boolean;
}

export class CashSourceLookupDto extends AccountingCodedRefDto implements ICashSourceLookup {
  @ApiProperty({ enum: ECashSourceKind })
  kind!: ECashSourceKind;

  @ApiProperty({ example: 'VND' })
  currencyCode!: string;

  @ApiProperty({ type: AccountingCodedRefDto })
  account!: AccountingCodedRefDto;
}

export class ExpenseItemLookupDto extends AccountingCodedRefDto implements IExpenseItemLookup {
  @ApiProperty({ type: String, format: 'uuid', nullable: true })
  parentId!: string | null;

  @ApiProperty({ example: 1 })
  level!: number;

  @ApiProperty()
  isDeductible!: boolean;
}

export class ProjectSubItemLookupDto
  extends AccountingCodedRefDto
  implements IProjectSubItemLookup
{
  @ApiProperty({ description: 'Of its cost type' })
  isDeductible!: boolean;
}

export class ProjectLookupDto extends AccountingCodedRefDto implements IProjectLookup {
  @ApiProperty({ type: ProjectSubItemLookupDto, isArray: true })
  subItems!: ProjectSubItemLookupDto[];
}

export class CashFlowIndicatorLookupDto
  extends AccountingCodedRefDto
  implements ICashFlowIndicatorLookup
{
  @ApiProperty({ description: 'A total line of B03: never chosen for a cash line.' })
  isTotal!: boolean;
}

/** Every list is in the order of its codes. */
export class AccountingLookupsResponseDto implements IAccountingLookups {
  @ApiProperty({ type: AccountingCodedRefDto, isArray: true })
  documentTypes!: AccountingCodedRefDto[];

  @ApiProperty({ type: CurrencyLookupDto, isArray: true })
  currencies!: CurrencyLookupDto[];

  @ApiProperty({ type: CashSourceLookupDto, isArray: true })
  cashSources!: CashSourceLookupDto[];

  @ApiProperty({ type: ExpenseItemLookupDto, isArray: true })
  expenseItems!: ExpenseItemLookupDto[];

  @ApiProperty({ type: ProjectLookupDto, isArray: true })
  projects!: ProjectLookupDto[];

  @ApiProperty({ type: CashFlowIndicatorLookupDto, isArray: true })
  cashFlowIndicators!: CashFlowIndicatorLookupDto[];
}

export class BookFilterOptionDto extends AccountingCodedRefDto implements IBookFilterOption {
  @ApiProperty({ description: '"Đang dùng"; of a project, "Đang thực hiện".' })
  isInUse!: boolean;
}

/** Every list is in the order of its codes, but `authors`, in that of the names. */
export class BookFilterLookupsResponseDto implements IBookFilterLookups {
  @ApiProperty({ type: BookFilterOptionDto, isArray: true })
  documentTypes!: BookFilterOptionDto[];

  @ApiProperty({ type: BookFilterOptionDto, isArray: true })
  departments!: BookFilterOptionDto[];

  @ApiProperty({ type: BookFilterOptionDto, isArray: true })
  expenseItems!: BookFilterOptionDto[];

  @ApiProperty({ type: BookFilterOptionDto, isArray: true })
  projects!: BookFilterOptionDto[];

  @ApiProperty({ type: BookFilterOptionDto, isArray: true })
  cashSources!: BookFilterOptionDto[];

  @ApiProperty({ type: UserRefResponseDto, isArray: true })
  authors!: UserRefResponseDto[];
}

export class EmployeeLookupResponseDto extends AccountingCodedRefDto implements IEmployeeLookup {
  @ApiProperty({ type: AccountingCodedRefDto, nullable: true })
  department!: AccountingCodedRefDto | null;

  @ApiProperty({ description: 'The record is "Đã nghỉ việc".' })
  isResigned!: boolean;
}
