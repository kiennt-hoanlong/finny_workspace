import {
  EAuditModule,
  EPermissionAction,
  ILarkPauseWarning,
  INoticeDetail,
  INoticeFilters,
  INoticeListItem,
  INoticeOpening,
  INoticeResendBatch,
  INoticeResendOutcome,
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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { PermissionReadByService } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { NoticeListQueryDto, NoticeResendBatchDto } from './dto/notice-list-query.dto';
import {
  LarkPauseWarningResponseDto,
  NoticeDetailResponseDto,
  NoticeFiltersResponseDto,
  NoticeListItemResponseDto,
  NoticeOpeningResponseDto,
  NoticeResendBatchResponseDto,
  NoticeResendOutcomeResponseDto,
} from './dto/notice-response.dto';
import { NoticeOpeningService } from './notice-opening.service';
import { NoticeResendService } from './notice-resend.service';
import { NoticeWarningsService } from './notice-warnings.service';
import { SentNoticesService } from './sent-notices.service';

const { Fin04 } = EAuditModule;
const { View, Update } = EPermissionAction;

/**
 * "Thông báo đã gửi" (FIN-04 UC-02). The cells are read by the services, not by the guard: a
 * viewer sees the notices of every company where they hold View of FIN-04, whatever company they
 * work in, and sends again where they hold Update. Nothing here edits or deletes a notice.
 */
@ApiTags('notices')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@Controller('notices')
export class SentNoticesController {
  constructor(
    private readonly notices: SentNoticesService,
    private readonly resends: NoticeResendService,
    private readonly warnings: NoticeWarningsService,
    private readonly openings: NoticeOpeningService,
  ) {}

  @ApiEnvelope(NoticeListItemResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  @PermissionReadByService(Fin04, View)
  @Get()
  findPage(
    @CurrentUser() user: IAuthUser,
    @Query() query: NoticeListQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<PaginatedResult<INoticeListItem>> {
    return this.notices.findPage(user.id, query, audit, path);
  }

  @ApiEnvelope(NoticeFiltersResponseDto)
  @PermissionReadByService(Fin04, View)
  @Get('filters')
  findFilters(
    @CurrentUser() user: IAuthUser,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<INoticeFilters> {
    return this.notices.findFilters(user.id, audit, path);
  }

  /** For the home page: asks no cell, and answers nothing to who is not an administrator. */
  @ApiEnvelope(LarkPauseWarningResponseDto, { nullable: true })
  @Get('pause-warning')
  findPauseWarning(@CurrentUser() user: IAuthUser): Promise<ILarkPauseWarning | null> {
    return this.warnings.findPause(user.id);
  }

  @ApiEnvelope(NoticeResendBatchResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @PermissionReadByService(Fin04, Update)
  @Get('resend-batches/:id')
  findBatch(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<INoticeResendBatch> {
    return this.resends.findBatch(user.id, id);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(NoticeResendBatchResponseDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  @PermissionReadByService(Fin04, Update)
  @AllowInactiveCompany()
  @Post('resend-batches')
  startBatch(
    @CurrentUser() user: IAuthUser,
    @Body() { noticeIds }: NoticeResendBatchDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<INoticeResendBatch> {
    return this.resends.startBatch(user.id, noticeIds, audit, path);
  }

  @ApiEnvelope(NoticeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @PermissionReadByService(Fin04, View)
  @Get(':id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<INoticeDetail> {
    return this.notices.findOne(user.id, id, audit, path);
  }

  /**
   * The button "Mở trong Finny" of a Lark message. Asks no cell of FIN-04: whoever is signed in
   * may press the button, and what they see is decided by their right on the record.
   */
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(NoticeOpeningResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @AllowInactiveCompany()
  @Post(':id/opening')
  open(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<INoticeOpening> {
    return this.openings.open(user, id);
  }

  /** Sending again changes no accounting data, so it also runs at a company that is inactive. */
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(NoticeResendOutcomeResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @PermissionReadByService(Fin04, Update)
  @AllowInactiveCompany()
  @Post(':id/resend')
  resend(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<INoticeResendOutcome> {
    return this.resends.resendOne(user.id, id, audit, path);
  }
}
