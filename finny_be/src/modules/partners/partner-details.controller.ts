import { EAuditModule, EPermissionAction, IPartnerHistoryEntry } from '@finny/shared';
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
import { PartnerHistoryEntryResponseDto } from './dto/partner-history-response.dto';
import { PartnerAccessGuard } from './partner-access.service';
import { PartnerHistoryService } from './partner-history.service';

/** What the page of a partner shows besides the partner itself (UC 4.3), read section by section. */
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
  constructor(private readonly history: PartnerHistoryService) {}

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
