import {
  EAuditModule,
  EPermissionAction,
  IPartnerAlias,
  IPartnerCodeChangeSummary,
  IPartnerHistoryEntry,
  IPartnerProvenance,
  IPartnerUsage,
} from '@finny/shared';
import {
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { PartnerAliasResponseDto } from './dto/partner-alias-response.dto';
import { PartnerCodeChangeSummaryResponseDto } from './dto/partner-code-change-summary-response.dto';
import { PartnerHistoryEntryResponseDto } from './dto/partner-history-response.dto';
import {
  PartnerMergeResponseDto,
  PartnerMergeSnapshotResponseDto,
} from './dto/partner-merge-history-response.dto';
import { PartnerProvenanceResponseDto } from './dto/partner-provenance-response.dto';
import { PartnerUsageResponseDto } from './dto/partner-usage-response.dto';
import { PartnerAccessGuard } from './partner-access.service';
import { PartnerDetailsService } from './partner-details.service';
import { PartnerHistoryService } from './partner-history.service';
import { PartnerMergeHistoryService } from './partner-merge-history.service';
import { IPartnerMergeSnapshotView, IPartnerMergeView } from './partner-merge-history.view';

/**
 * What the page of a partner shows besides the partner itself (UC 4.3), read section by section, and
 * what its edit form asks (UC 4.2).
 */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partners/:id')
export class PartnerDetailsController {
  constructor(
    private readonly details: PartnerDetailsService,
    private readonly history: PartnerHistoryService,
    private readonly merges: PartnerMergeHistoryService,
  ) {}

  /** "Tên gọi khác", newest first. */
  @ApiEnvelope(PartnerAliasResponseDto, { isArray: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('aliases')
  findAliases(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerAlias[]> {
    return this.details.findAliases(id);
  }

  /** "Nguồn tạo" and "Mã cũ" of "Thông tin chung". */
  @ApiEnvelope(PartnerProvenanceResponseDto)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('provenance')
  findProvenance(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerProvenance> {
    return this.details.findProvenance(id);
  }

  /** Whether "Sửa đối tác" needs a reason for some changes (QT-26 a): the cell of the edit. */
  @ApiEnvelope(PartnerUsageResponseDto)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Get('usage')
  findUsage(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerUsage> {
    return this.details.findUsage(id);
  }

  /** "Yêu cầu đổi mã", newest first. */
  @ApiEnvelope(PartnerCodeChangeSummaryResponseDto, { isArray: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('code-changes')
  findCodeChanges(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerCodeChangeSummary[]> {
    return this.details.findCodeChanges(id);
  }

  /** "Lịch sử gộp" (step 6), newest first: the merges the partner took part in. */
  @ApiEnvelope(PartnerMergeResponseDto, { isArray: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('merges')
  findMerges(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerMergeView[]> {
    return this.merges.findAll(id);
  }

  /** "Xem bản chụp" of one of them. */
  @ApiEnvelope(PartnerMergeSnapshotResponseDto)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('merges/:mergeId/snapshot')
  findMergeSnapshot(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('mergeId', ParseUUIDPipe) mergeId: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IPartnerMergeSnapshotView> {
    return this.merges.findSnapshot(id, mergeId, user);
  }

  @ApiEnvelope(PartnerHistoryEntryResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get('history')
  findHistory(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordHistoryQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<PaginatedResult<IPartnerHistoryEntry>> {
    return this.history.findPage(id, user, query);
  }
}
