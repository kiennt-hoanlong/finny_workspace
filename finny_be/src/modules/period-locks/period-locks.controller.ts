import {
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EAuditModule,
  EPermissionAction,
  IPeriodLockPreview,
} from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AccountingPeriodQueryDto } from './dto/accounting-period-query.dto';
import {
  AccountingPeriodListItemResponseDto,
  PeriodLedgerCheckResponseDto,
  PeriodLockEventResponseDto,
  PeriodLockPreviewResponseDto,
  PeriodReopenResultResponseDto,
} from './dto/period-lock-response.dto';
import { PeriodLockDto } from './dto/period-lock.dto';
import { PeriodReopenDto } from './dto/period-reopen.dto';
import { IPeriodLockEventRow, PeriodHistoryService } from './period-history.service';
import { PeriodListService } from './period-list.service';
import { PeriodLockService } from './period-lock.service';
import { IAccountingPeriodListRow } from './period-lock.view';
import { PeriodReopenService } from './period-reopen.service';

const { Fin02 } = EAuditModule;
const { View, LockPeriod, Reopen } = EPermissionAction;

const ERRORS = [
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.TOO_MANY_REQUESTS,
] as const;

/** "Danh mục › Năm và kỳ", the periods of one year (FIN-02 UC 4.4 bước 1). */
@ApiTags('fiscal-years')
@ApiBearerAuth()
@ApiErrors(...ERRORS)
@Controller('fiscal-years')
export class FiscalYearPeriodsController {
  constructor(private readonly list: PeriodListService) {}

  /** By number, filtered by status; each row says what the caller may do on it. */
  @ApiEnvelope(AccountingPeriodListItemResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/periods')
  findPeriods(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AccountingPeriodQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountingPeriodListRow[]> {
    return this.list.findForYear(user, id, query);
  }
}

/**
 * Lock, reopen, history and "Kiểm tra sổ" of a period of the working company (FIN-02 UC 4.4). A
 * period of another company is not found (R33). No route changes or deletes a line of the history
 * (QT-21 b, R27).
 */
@ApiTags('accounting-periods')
@ApiBearerAuth()
@ApiErrors(...ERRORS)
@Controller('accounting-periods')
export class PeriodLocksController {
  constructor(
    private readonly locks: PeriodLockService,
    private readonly reopening: PeriodReopenService,
    private readonly history: PeriodHistoryService,
  ) {}

  /** Runs the balance reconciliation of FIN-13 as the dialog opens (3, 3d): it takes seconds. */
  @ApiEnvelope(PeriodLockPreviewResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, LockPeriod)
  @Get(':id/lock-preview')
  preview(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPeriodLockPreview> {
    return this.locks.preview(user, id, context);
  }

  @ApiEnvelope(AccountingPeriodListItemResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, LockPeriod)
  @Post(':id/lock')
  lock(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PeriodLockDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountingPeriodListRow> {
    return this.locks.lock(user, id, dto, context);
  }

  @ApiEnvelope(PeriodReopenResultResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  // A reopening at once asks `x-confirm-password` (mục 2.3 dòng 13); a request to the CEO does
  // not. The service asks it, knowing which one this is.
  @RequireAccountingPermission(Fin02, Reopen)
  @Post(':id/reopen')
  reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PeriodReopenDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
    @Headers(CONFIRM_PASSWORD_HEADER) confirmPassword: string | undefined,
  ) {
    return this.reopening.reopen(user, id, dto, context, decodeConfirmPassword(confirmPassword));
  }

  @ApiEnvelope(PeriodLockEventResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/history')
  findHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IPeriodLockEventRow[]> {
    return this.history.findHistory(user, id);
  }

  /**
   * A POST: a mismatch is logged and told to the CEO (issue #37). An action of View that changes no
   * data, so it runs while the company is inactive too (TC E37); `x-company-id` is still checked.
   */
  @AllowInactiveCompany()
  @ApiEnvelope(PeriodLedgerCheckResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, View)
  @Post(':id/ledger-check')
  checkLedger(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ) {
    return this.history.check(user, id, context);
  }
}
