import { EAuditModule, EPermissionAction, IReportLine, IReportLineAccount } from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  ReportLineAccountResponseDto,
  ReportLineResponseDto,
} from './dto/report-line-response.dto';
import {
  RemoveReportLineAccountQueryDto,
  ReportLineAccountInputDto,
  ReportLineQueryDto,
  UpdateReportLineAccountInputDto,
} from './dto/report-line.dto';
import { ReportLineAccountWritesService } from './report-line-account-writes.service';
import { ReportLineReadsService } from './report-line-reads.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Chỉ tiêu báo cáo" (FIN-02 UC 4.5), shared by the group. The lines are preloaded and
 * have no write route (QT-24 a); the accounts under them do, each with its FIN-02 cell at the
 * working company (QT-63), which has to be active.
 */
@ApiTags('report-lines')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('report-lines')
export class ReportLinesController {
  constructor(
    private readonly reads: ReportLineReadsService,
    private readonly writes: ReportLineAccountWritesService,
  ) {}

  @ApiEnvelope(ReportLineResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(@Query() { template }: ReportLineQueryDto): Promise<IReportLine[]> {
    return this.reads.findAll(template);
  }

  @ApiEnvelope(ReportLineAccountResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':lineId/accounts')
  findAccounts(@Param('lineId', ParseUUIDPipe) lineId: string): Promise<IReportLineAccount[]> {
    return this.reads.findAccounts(lineId);
  }

  @ApiEnvelope(ReportLineAccountResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post(':lineId/accounts')
  create(
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Body() dto: ReportLineAccountInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IReportLineAccount> {
    return this.writes.create(lineId, dto, context);
  }

  @ApiEnvelope(ReportLineAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':lineId/accounts/:id')
  update(
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReportLineAccountInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IReportLineAccount> {
    return this.writes.update(lineId, id, dto, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':lineId/accounts/:id')
  remove(
    @Param('lineId', ParseUUIDPipe) lineId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { expectedUpdatedAt }: RemoveReportLineAccountQueryDto,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.writes.remove(lineId, id, expectedUpdatedAt, context);
  }
}
