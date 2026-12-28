import {
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EAuditModule,
  EPermissionAction,
  IRecordHistoryEntry,
  IUserListFilters,
  IUserLockResult,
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
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import {
  PermissionReadByService,
  RequirePermission,
} from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { RecordHistoryEntryResponseDto } from '../audit-log/dto/record-history-entry-response.dto';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { CreateUserDto } from './dto/create-user.dto';
import {
  CreatedUserResponseDto,
  TemporaryPasswordIssueResponseDto,
} from './dto/temporary-password-issue-response.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserDetailResponseDto } from './dto/user-detail-response.dto';
import { UserListQueryDto } from './dto/user-list-query.dto';
import { UserListFiltersResponseDto, UserListItemResponseDto } from './dto/user-list-response.dto';
import { UserLockResultResponseDto } from './dto/user-lock-result-response.dto';
import { UserAccountsService } from './user-accounts.service';
import {
  ICreatedUserView,
  ITemporaryPasswordIssueView,
  IUserDetailView,
  IUserListItemView,
} from './user-admin.view';
import { UserDirectoryService } from './user-directory.service';
import { UserEditsService } from './user-edits.service';
import { UserHistoryService } from './user-history.service';
import { UserLocksService } from './user-locks.service';

const { Fin01 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

const CONFIRM_HEADER = {
  name: CONFIRM_PASSWORD_HEADER,
  description: "The caller's own password, URI-encoded (FIN-01 QT-03b)",
} as const;

/**
 * "Người dùng" (FIN-01 UC 4.4 and 4.5). There is no route that deletes a user (QT-09). Four routes
 * carry no cell that a guard checks because an active director reaches them without one (QT-10a): the
 * list, its filters, the user page and the emergency lock; their service checks who may. Two routes
 * ask for the caller's password in their service, not through `@ConfirmPassword()`: an edit only
 * needs it when it changes the email of someone else, and the emergency lock first checks who is
 * asking.
 * At an inactive working company the edit only goes through for a change of the email alone
 * (QT-16.3 b): its service refuses the rest.
 */
@ApiTags('users')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('users')
export class UsersController {
  constructor(
    private readonly directory: UserDirectoryService,
    private readonly accounts: UserAccountsService,
    private readonly edits: UserEditsService,
    private readonly locks: UserLocksService,
    private readonly history: UserHistoryService,
  ) {}

  @ApiEnvelope(UserListItemResponseDto, { paginated: true })
  @PermissionReadByService(Fin01, View)
  @Get()
  findPage(
    @CurrentUser() user: IAuthUser,
    @Query() query: UserListQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<PaginatedResult<IUserListItemView>> {
    return this.directory.findPage(user, query, audit, path);
  }

  @ApiEnvelope(UserListFiltersResponseDto)
  @PermissionReadByService(Fin01, View)
  @Get('filters')
  findFilters(
    @CurrentUser() user: IAuthUser,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUserListFilters> {
    return this.directory.findFilters(user, audit, path);
  }

  @ApiEnvelope(UserDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @PermissionReadByService(Fin01, View)
  @Get(':id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUserDetailView> {
    return this.directory.findOne(user, id, audit, path);
  }

  /** UC 4.5 step 7. A director who opens the page without the cell (QT-10a) has no history. */
  @ApiEnvelope(RecordHistoryEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, View)
  @Get(':id/history')
  findHistory(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordHistoryQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.history.findPage(user, id, query, { audit, path });
  }

  @ApiEnvelope(CreatedUserResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequirePermission(Fin01, Create)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreateUserDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICreatedUserView> {
    return this.accounts.create(user, dto, audit);
  }

  @ApiEnvelope(UserDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @ApiHeader({ ...CONFIRM_HEADER, required: false })
  @RequirePermission(Fin01, Update)
  @AllowInactiveCompany()
  @Patch(':id')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @Headers(CONFIRM_PASSWORD_HEADER) confirmPassword: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUserDetailView> {
    return this.edits.update(user, id, dto, {
      confirmPassword: decodeConfirmPassword(confirmPassword),
      audit,
      path,
    });
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(TemporaryPasswordIssueResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @ApiHeader(CONFIRM_HEADER)
  @RequirePermission(Fin01, Update)
  @AllowInactiveCompany()
  @ConfirmPassword()
  @Post(':id/temporary-password')
  reissueTemporaryPassword(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<ITemporaryPasswordIssueView> {
    return this.accounts.reissueTemporaryPassword(user, id, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(UserLockResultResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin01, Remove)
  @AllowInactiveCompany()
  @Post(':id/lock')
  lock(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUserLockResult> {
    return this.locks.lock(user, id, audit, path);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(TemporaryPasswordIssueResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @ApiHeader(CONFIRM_HEADER)
  @RequirePermission(Fin01, Remove)
  @AllowInactiveCompany()
  @ConfirmPassword()
  @Post(':id/unlock')
  unlock(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<ITemporaryPasswordIssueView> {
    return this.locks.unlock(user, id, audit);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Every temporary lock of the email is gone' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin01, Remove)
  @Delete(':id/temporary-lock')
  removeTemporaryLock(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.accounts.removeTemporaryLock(user, id, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(UserLockResultResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @ApiHeader(CONFIRM_HEADER)
  @Post(':id/emergency-lock')
  lockInEmergency(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Headers(CONFIRM_PASSWORD_HEADER) confirmPassword: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUserLockResult> {
    return this.locks.lockInEmergency(user, id, {
      confirmPassword: decodeConfirmPassword(confirmPassword),
      audit,
      path,
    });
  }
}
