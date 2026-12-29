import { EAuditModule, EPermissionAction } from '@finny/shared';
import { IPartnerCodeChangePreview } from '@finny/shared';
import { UseGuards } from '@nestjs/common';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerCodeChangeDto } from './dto/create-partner-code-change.dto';
import {
  ApprovePartnerCodeChangeDto,
  RejectPartnerCodeChangeDto,
} from './dto/decide-partner-code-change.dto';
import {
  PartnerCodeChangePreviewResponseDto,
  PartnerCodeChangeResponseDto,
} from './dto/partner-code-change-response.dto';
import { PartnerAccessGuard } from './partner-access.service';
import { IPartnerCodeChangeView } from './partner-code-change.view';
import { PartnerCodeChangesService } from './partner-code-changes.service';

/**
 * UC 4.10, from a partner: send a code change request with the Update cell of FIN-03 at the
 * working company (QT-19 d), or find the one that waits.
 */
@ApiTags('partner-code-changes')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partners/:id/code-changes')
export class PartnerCodeChangeRequestsController {
  constructor(private readonly codeChanges: PartnerCodeChangesService) {}

  /** Answers with the request, waiting. */
  @ApiEnvelope(PartnerCodeChangeResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Post()
  create(
    @Param('id', ParseUUIDPipe) partnerId: string,
    @Body() dto: CreatePartnerCodeChangeDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    return this.codeChanges.create(partnerId, dto, actor, context);
  }

  /** `data` is `null` when no request waits. */
  @ApiEnvelope(PartnerCodeChangeResponseDto, { nullable: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('pending')
  findPending(
    @Param('id', ParseUUIDPipe) partnerId: string,
    @CurrentUser() viewer: IAuthUser,
  ): Promise<IPartnerCodeChangeView | null> {
    return this.codeChanges.findPending(partnerId, viewer);
  }
}

/**
 * UC 4.10, a request: anyone signed in opens it, from any working company (QT-24.2 f). The steps
 * are decided by role at the request's company, not by permission (QT-24.2 c).
 */
@ApiTags('partner-code-changes')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partner-code-changes')
export class PartnerCodeChangesController {
  constructor(private readonly codeChanges: PartnerCodeChangesService) {}

  /** Before `:id`, which would take `preview` for an id. */
  @ApiEnvelope(PartnerCodeChangePreviewResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('preview')
  preview(@CurrentUser() viewer: IAuthUser): Promise<IPartnerCodeChangePreview> {
    return this.codeChanges.preview(viewer);
  }

  /**
   * "Đề nghị chờ tôi duyệt" (FIN-01 QT-44.7 f): the requests whose waiting step is the caller's to
   * decide, oldest first, those of an inactive company too (`company.isActive`). Like a request
   * itself, it needs no cell (QT-24.2 f). Before `:id`.
   */
  @ApiEnvelope(PartnerCodeChangeResponseDto, { isArray: true })
  @Get('waiting-for-me')
  findWaitingForMe(@CurrentUser() viewer: IAuthUser): Promise<IPartnerCodeChangeView[]> {
    return this.codeChanges.findWaitingFor(viewer);
  }

  @ApiEnvelope(PartnerCodeChangeResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() viewer: IAuthUser,
  ): Promise<IPartnerCodeChangeView> {
    return this.codeChanges.findOne(id, viewer);
  }

  /** Answers with the request: still waiting for the next step, or APPROVED after the last. */
  @ApiEnvelope(PartnerCodeChangeResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/approve')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApprovePartnerCodeChangeDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    return this.codeChanges.approve(id, dto, actor, context);
  }

  /** Answers with the request, now REJECTED. */
  @ApiEnvelope(PartnerCodeChangeResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/reject')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPartnerCodeChangeDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    return this.codeChanges.reject(id, dto, actor, context);
  }

  /** Answers with the request, now WITHDRAWN. */
  @ApiEnvelope(PartnerCodeChangeResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/withdraw')
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerCodeChangeView> {
    return this.codeChanges.withdraw(id, actor, context);
  }
}
