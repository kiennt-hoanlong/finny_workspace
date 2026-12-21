import {
  EAuditModule,
  EPermissionAction,
  IAccountLedger,
  IPartyBalances,
  ITrialBalance,
} from '@finny/shared';
import {
  applyDecorators,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AccountLedgerService } from './account-ledger.service';
import {
  AccountLedgerResponseDto,
  PartyBalancesResponseDto,
  TrialBalanceResponseDto,
} from './dto/ledger-books-response.dto';
import {
  AccountLedgerQueryDto,
  PartyBalanceQueryDto,
  TrialBalanceQueryDto,
} from './dto/ledger-books.dto';
import { LedgerBalanceTablesService } from './ledger-balance-tables.service';
import { ILedgerFile, LedgerExportService } from './ledger-export.service';

const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * An export answers the file itself. A POST, since each leaves a line in the audit log; it changes
 * nothing in the books, so an inactive company, which can still be looked at, exports too.
 */
const ExcelExport = (path: string): MethodDecorator =>
  applyDecorators(
    ApiOkResponse({
      description: 'The Excel file, named in `Content-Disposition`',
      content: { [XLSX]: { schema: { type: 'string', format: 'binary' } } },
    }),
    AllowInactiveCompany(),
    HttpCode(HttpStatus.OK),
    Post(path),
  );

const toExcelResponse = ({ fileName, bytes }: ILedgerFile): StreamableFile =>
  new StreamableFile(bytes, {
    type: XLSX,
    disposition: `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
  });

/**
 * FIN-13 UC 4.7 to 4.9: the ledger of an account, the trial balance and the balances by party. To
 * look at them and to take them away as a file ask for the same cell (QT-38, QT-61 a).
 */
@ApiTags('ledger')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@RequireAccountingPermission(EAuditModule.Fin13, EPermissionAction.View)
@Controller('ledger')
export class LedgerBooksController {
  constructor(
    private readonly ledgers: AccountLedgerService,
    private readonly tables: LedgerBalanceTablesService,
    private readonly exports: LedgerExportService,
  ) {}

  /** 5.1: "Sổ cái", and "Sổ chi tiết" once a filter narrows it. */
  @ApiEnvelope(AccountLedgerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.UNPROCESSABLE_ENTITY)
  @Get('accounts/:accountId')
  readLedger(
    @CurrentUser() user: IAuthUser,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Query() query: AccountLedgerQueryDto,
  ): Promise<IAccountLedger> {
    return this.ledgers.read(user, accountId, query);
  }

  /** 5.2: "Bảng cân đối số phát sinh". */
  @ApiEnvelope(TrialBalanceResponseDto)
  @Get('trial-balance')
  readTrialBalance(
    @CurrentUser() user: IAuthUser,
    @Query() query: TrialBalanceQueryDto,
  ): Promise<ITrialBalance> {
    return this.tables.readTrialBalance(user, query);
  }

  /** 5.3: "Số dư theo đối tượng" of one account. */
  @ApiEnvelope(PartyBalancesResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.UNPROCESSABLE_ENTITY)
  @Get('party-balances')
  readPartyBalances(
    @CurrentUser() user: IAuthUser,
    @Query() query: PartyBalanceQueryDto,
  ): Promise<IPartyBalances> {
    return this.tables.readPartyBalances(user, query);
  }

  /** 5.5, of 5.1. */
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.UNPROCESSABLE_ENTITY)
  @ExcelExport('accounts/:accountId/export')
  async exportLedger(
    @CurrentUser() user: IAuthUser,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Query() query: AccountLedgerQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    return toExcelResponse(await this.exports.exportLedger(user, accountId, query, audit));
  }

  /** 5.5, of 5.2. */
  @ApiErrors(HttpStatus.UNPROCESSABLE_ENTITY)
  @ExcelExport('trial-balance/export')
  async exportTrialBalance(
    @CurrentUser() user: IAuthUser,
    @Query() query: TrialBalanceQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    return toExcelResponse(await this.exports.exportTrialBalance(user, query, audit));
  }

  /** 5.5, of 5.3. */
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.UNPROCESSABLE_ENTITY)
  @ExcelExport('party-balances/export')
  async exportPartyBalances(
    @CurrentUser() user: IAuthUser,
    @Query() query: PartyBalanceQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    return toExcelResponse(await this.exports.exportPartyBalances(user, query, audit));
  }
}
