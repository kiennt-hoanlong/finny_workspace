import {
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EAuditModule,
  EPermissionAction,
  IAccountRaisePreview,
  IRecordHistoryEntry,
} from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { RecordHistoryEntryResponseDto } from '../audit-log/dto/record-history-entry-response.dto';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { AccountReadsService, IAccountExportView } from './account-reads.service';
import { AccountStatusService } from './account-status.service';
import { AccountWritesService } from './account-writes.service';
import { IAccountViewRow } from './account.view';
import { AccountQueryDto } from './dto/account-query.dto';
import { AccountRaiseQueryDto } from './dto/account-raise-query.dto';
import {
  AccountExportResponseDto,
  AccountRaisePreviewResponseDto,
  AccountResponseDto,
} from './dto/account-response.dto';
import { CreateAccountDto } from './dto/create-account.dto';
import { UpdateAccountDto } from './dto/update-account.dto';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove, Export } = EPermissionAction;

/**
 * "Hệ thống tài khoản" (FIN-02 UC 4.1, 4.2). Each route names its FIN-02 cell at the working
 * company and refuses whoever holds the administrator role (4b). An own account of another
 * company is not found.
 */
@ApiTags('accounts')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('accounts')
export class AccountsController {
  constructor(
    private readonly reads: AccountReadsService,
    private readonly writes: AccountWritesService,
    private readonly statuses: AccountStatusService,
  ) {}

  @ApiEnvelope(AccountResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findTree(
    @Query() query: AccountQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountViewRow[]> {
    return this.reads.findTree(user, query);
  }

  /** UC 4.1 bước 6: the rows of the file, which the browser writes. Logs nothing (see `done`). */
  @ApiEnvelope(AccountExportResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Export)
  @Post('export')
  exportRows(
    @Query() query: AccountQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountExportView> {
    return this.reads.exportRows(user, query);
  }

  /** The browser has written the file: one line "Xuất dữ liệu" (6b, a failed file, sends none). */
  @ApiNoContentResponse({ description: 'The export is logged' })
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Export)
  @Post('export/done')
  recordExport(
    @Query() query: AccountQueryDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.reads.recordExport(user, query, context);
  }

  @ApiEnvelope(AccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountViewRow> {
    return this.reads.findOne(user, id);
  }

  @ApiEnvelope(RecordHistoryEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/history')
  findHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordHistoryQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.reads.findHistory(user, id, query);
  }

  /**
   * The step before "Sửa" saves a stricter level, so it asks for "Sửa" here; "Đổi chính sách" is
   * asked for by the service, at the company the scope of the account names (QT-63 f).
   */
  @ApiEnvelope(AccountRaisePreviewResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Get(':id/control-raise')
  previewRaise(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AccountRaiseQueryDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IAccountRaisePreview> {
    return this.writes.previewRaise(id, query.level, user, { audit, path });
  }

  @ApiEnvelope(AccountResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: CreateAccountDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IAccountViewRow> {
    return this.writes.create(dto, user, { audit, path });
  }

  /**
   * Lifting the posting lock, or another manual control level, asks for the caller's password
   * (FIN-02 mục 2.3 dòng 13).
   */
  @ApiEnvelope(AccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @ApiHeader({
    name: CONFIRM_PASSWORD_HEADER,
    description:
      "The caller's own password, URI-encoded, when lifting the posting lock or changing the manual control level",
    required: false,
  })
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAccountDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
    @Headers(CONFIRM_PASSWORD_HEADER) confirmPassword: string | undefined,
  ): Promise<IAccountViewRow> {
    const password = decodeConfirmPassword(confirmPassword);
    return this.writes.update(id, dto, user, { audit, path }, password);
  }

  @ApiEnvelope(AccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountViewRow> {
    return this.statuses.deactivate(id, user, context);
  }

  @ApiEnvelope(AccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountViewRow> {
    return this.statuses.reactivate(id, user, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.statuses.remove(id, user, context);
  }
}
