import {
  EAuditModule,
  EPermissionAction,
  IDEMPOTENCY_KEY_HEADER,
  IMisaExport,
  IMisaExportCheck,
  IMisaNewPartners,
} from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  MisaExportCheckResponseDto,
  MisaExportResponseDto,
  MisaNewPartnersResponseDto,
} from './dto/misa-export-response.dto';
import {
  MisaExportInputDto,
  MisaExportListQueryDto,
  MisaPeriodQueryDto,
} from './dto/misa-export.dto';
import { ApiExcelFile, toExcelResponse } from './excel-response';
import { readIdempotencyKey } from './journal-entries.controller';
import { MisaExportsService } from './misa-exports.service';

const { Fin02 } = EAuditModule;

/**
 * FIN-13 UC 4.7 step 11 and FIN-02 QT-89: "Xuất sang MISA". The guard checks the cell of FIN-02;
 * what the file asks for beyond it (M-13) is checked in the service.
 */
@ApiTags('misa-exports')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('misa-exports')
export class MisaExportsController {
  constructor(private readonly exports: MisaExportsService) {}

  /** Whether MISA has to get new partners before the file of the period (QT-89, "Đối tác mới"). */
  @ApiEnvelope(MisaNewPartnersResponseDto)
  @RequireAccountingPermission(Fin02, EPermissionAction.Export)
  @Get('new-partners')
  findNewPartners(
    @CurrentUser() user: IAuthUser,
    @Query() { periodId }: MisaPeriodQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IMisaNewPartners> {
    return this.exports.findNewPartners({ user, audit, path }, periodId);
  }

  /** 4.9: what an export of the period would find, without making one. */
  @ApiEnvelope(MisaExportCheckResponseDto)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, EPermissionAction.Export)
  @Post('check')
  check(
    @CurrentUser() user: IAuthUser,
    @Body() dto: MisaExportInputDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IMisaExportCheck> {
    return this.exports.check({ user, audit, path }, dto);
  }

  /** 4.10: makes an export and keeps its file. */
  @ApiEnvelope(MisaExportResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: false })
  @RequireAccountingPermission(Fin02, EPermissionAction.Export)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: MisaExportInputDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IMisaExport> {
    return this.exports.create({ user, audit, path }, dto, readIdempotencyKey(idempotencyKey));
  }

  /** 4.11: "Các lần đã xuất sang MISA", under the general journal (QT-89 k). */
  @ApiEnvelope(MisaExportResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin02, EPermissionAction.View)
  @Get()
  list(
    @CurrentUser() user: IAuthUser,
    @Query() query: MisaExportListQueryDto,
  ): Promise<PaginatedResult<IMisaExport>> {
    return this.exports.list(user, query);
  }

  /** 4.12: the file of an export. */
  @ApiExcelFile()
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, EPermissionAction.Export)
  @Get(':id/file')
  async openFile(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<StreamableFile> {
    return toExcelResponse(await this.exports.openFile({ user, audit, path }, id));
  }
}
