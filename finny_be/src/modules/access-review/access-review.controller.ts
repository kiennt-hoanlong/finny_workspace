import {
  EAuditModule,
  EPermissionAction,
  IAccessReviewFilters,
  IAccessReviewPrintout,
  IAccessReviewRow,
  IReviewLoginAttempt,
  IReviewSession,
  ISessionReviewFilters,
  ISessionsEnded,
} from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AccessReviewService } from './access-review.service';
import {
  AccessReviewQueryDto,
  LoginAttemptReviewQueryDto,
  SessionReviewQueryDto,
} from './dto/access-review-query.dto';
import {
  AccessReviewFiltersResponseDto,
  AccessReviewPrintoutResponseDto,
  AccessReviewRowResponseDto,
  ReviewLoginAttemptResponseDto,
  ReviewSessionResponseDto,
  SessionReviewFiltersResponseDto,
  SessionsEndedResponseDto,
} from './dto/access-review-response.dto';
import { LoginAttemptReviewService } from './login-attempt-review.service';
import { SessionReviewService } from './session-review.service';

const { Fin01 } = EAuditModule;
const { View, Update } = EPermissionAction;

/**
 * "Rà soát quyền" and "Phiên đăng nhập" (FIN-01 UC 4.12). Reading needs the View cell of FIN-01;
 * each list covers the companies where the caller holds it. Ending a session needs Update (K1b).
 * Nothing here edits or deletes a login attempt (QT-06).
 */
@ApiTags('access-review')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller()
export class AccessReviewController {
  constructor(
    private readonly review: AccessReviewService,
    private readonly sessions: SessionReviewService,
    private readonly loginAttempts: LoginAttemptReviewService,
  ) {}

  @ApiEnvelope(AccessReviewRowResponseDto, { paginated: true })
  @RequirePermission(Fin01, View)
  @Get('access-review')
  findPage(
    @CurrentUser() user: IAuthUser,
    @Query() query: AccessReviewQueryDto,
  ): Promise<PaginatedResult<IAccessReviewRow>> {
    return this.review.findPage(user, query);
  }

  @ApiEnvelope(AccessReviewFiltersResponseDto)
  @RequirePermission(Fin01, View)
  @Get('access-review/filters')
  findFilters(@CurrentUser() user: IAuthUser): Promise<IAccessReviewFilters> {
    return this.review.findFilters(user);
  }

  /** Reads only: the print itself is logged by `POST access-review/prints`. */
  @ApiEnvelope(AccessReviewPrintoutResponseDto)
  @RequirePermission(Fin01, View)
  @Get('access-review/printout')
  findPrintout(
    @CurrentUser() user: IAuthUser,
    @Query() query: AccessReviewQueryDto,
  ): Promise<IAccessReviewPrintout> {
    return this.review.findPrintout(user, query);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The print is logged' })
  @RequirePermission(Fin01, View)
  @Post('access-review/prints')
  recordPrint(
    @CurrentUser() user: IAuthUser,
    @Body() query: AccessReviewQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.review.recordPrint(user, query, audit);
  }

  @ApiEnvelope(ReviewSessionResponseDto, { paginated: true })
  @RequirePermission(Fin01, View)
  @Get('access-review/sessions')
  findSessions(
    @CurrentUser() user: IAuthUser,
    @Query() query: SessionReviewQueryDto,
  ): Promise<PaginatedResult<IReviewSession>> {
    return this.sessions.findPage(user, query);
  }

  @ApiEnvelope(SessionReviewFiltersResponseDto)
  @RequirePermission(Fin01, View)
  @Get('access-review/sessions/filters')
  findSessionFilters(@CurrentUser() user: IAuthUser): Promise<ISessionReviewFilters> {
    return this.sessions.findFilters(user);
  }

  @ApiEnvelope(ReviewLoginAttemptResponseDto, { paginated: true })
  @RequirePermission(Fin01, View)
  @Get('access-review/login-attempts')
  findLoginAttempts(
    @CurrentUser() user: IAuthUser,
    @Query() query: LoginAttemptReviewQueryDto,
  ): Promise<PaginatedResult<IReviewLoginAttempt>> {
    return this.loginAttempts.findPage(user, query);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The session has ended' })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, Update)
  @Post('access-review/sessions/:id/end')
  endSession(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.sessions.endOne(user, id, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(SessionsEndedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, Update)
  @Post('users/:id/sessions/end')
  endSessionsOf(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<ISessionsEnded> {
    return this.sessions.endAllOf(user, id, audit);
  }
}
