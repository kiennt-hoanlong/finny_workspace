import {
  EAuditModule,
  EPermissionAction,
  IAuditLogDetail,
  IAuditLogFilterOptions,
  IAuditLogRow,
} from '@finny/shared';
import { Controller, Get, HttpStatus, Param, ParseIntPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AuditLogReadService } from './audit-log-read.service';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';
import {
  AuditLogDetailResponseDto,
  AuditLogFilterOptionsResponseDto,
  AuditLogRowResponseDto,
} from './dto/audit-log-response.dto';

const { Fin21 } = EAuditModule;
const { View } = EPermissionAction;

/**
 * The screen "Nhật ký truy cập" (FIN-21 UC-02). Every route reads and needs the View cell of
 * FIN-21 at the working company, active or not. No route here, or anywhere, changes or removes a
 * line (QT-06): looking at the log writes no line either.
 */
@ApiTags('audit-logs')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('audit-logs')
export class AuditLogReadController {
  constructor(private readonly auditLogs: AuditLogReadService) {}

  @ApiEnvelope(AuditLogRowResponseDto, { paginated: true })
  @RequirePermission(Fin21, View)
  @Get()
  findPage(
    @CurrentUser() user: IAuthUser,
    @Query() query: AuditLogQueryDto,
  ): Promise<PaginatedResult<IAuditLogRow>> {
    return this.auditLogs.findPage(user, query);
  }

  @ApiEnvelope(AuditLogFilterOptionsResponseDto)
  @RequirePermission(Fin21, View)
  @Get('filter-options')
  findFilterOptions(@CurrentUser() user: IAuthUser): Promise<IAuditLogFilterOptions> {
    return this.auditLogs.findFilterOptions(user);
  }

  /** After `filter-options`, which is not the number of a line. */
  @ApiEnvelope(AuditLogDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin21, View)
  @Get(':seq')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('seq', ParseIntPipe) seq: number,
  ): Promise<IAuditLogDetail> {
    return this.auditLogs.findOne(user, seq);
  }
}
