import { EAuditModule, EPermissionAction, IAuditRecordHistory } from '@finny/shared';
import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AuditRecordHistoryService } from './audit-record-history.service';
import { AuditRecordHistoryQueryDto } from './dto/audit-record-history-query.dto';
import { AuditRecordHistoryResponseDto } from './dto/audit-record-history-response.dto';

/**
 * "Xem lịch sử bản ghi" from a line of the access log (FIN-21 UC-02 step 6). It reads only, and
 * needs the View cell of FIN-21 at the working company, active or not. Its own path: under
 * `audit-logs` it would be taken for the number of a line.
 */
@ApiTags('audit-logs')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('audit-record-history')
export class AuditRecordHistoryController {
  constructor(private readonly histories: AuditRecordHistoryService) {}

  @ApiEnvelope(AuditRecordHistoryResponseDto)
  @RequirePermission(EAuditModule.Fin21, EPermissionAction.View)
  @Get()
  findPage(
    @CurrentUser() user: IAuthUser,
    @Query() query: AuditRecordHistoryQueryDto,
  ): Promise<IAuditRecordHistory> {
    return this.histories.findPage(user, query);
  }
}
