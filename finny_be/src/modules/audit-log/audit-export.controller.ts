import {
  EAuditModule,
  EPermissionAction,
  IAuditExport,
  IAuditExportCount,
  IDEMPOTENCY_KEY_HEADER,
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
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { ApiExcelFile, XLSX_CONTENT_TYPE } from '../journal/excel-response';
import { readIdempotencyKey } from '../journal/journal-entries.controller';
import { AuditExportsService } from './audit-exports.service';
import {
  AuditExportCountResponseDto,
  AuditExportResponseDto,
} from './dto/audit-export-response.dto';
import { AuditExportInputDto } from './dto/audit-export.dto';
import { AuditLogQueryDto } from './dto/audit-log-query.dto';

const { Fin21 } = EAuditModule;
const { Export } = EPermissionAction;

/**
 * "Xuất Excel" of the screen "Nhật ký truy cập" (FIN-21 UC-04). Every route needs the Export cell
 * of FIN-21, and with it the View cell, at the working company, active or not: an export changes
 * nothing of the company (decided by the owner, 31/12/2026).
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
export class AuditExportController {
  constructor(private readonly exports: AuditExportsService) {}

  /** Steps 1 and 2: what the confirmation dialog announces. Writes nothing. */
  @ApiEnvelope(AuditExportCountResponseDto)
  @RequirePermission(Fin21, Export)
  @Get('export/count')
  count(
    @CurrentUser() user: IAuthUser,
    @Query() query: AuditLogQueryDto,
  ): Promise<IAuditExportCount> {
    return this.exports.count(user, query);
  }

  /** Step 3: asks for the file, which is written in the background. */
  @ApiEnvelope(AuditExportResponseDto, { status: HttpStatus.ACCEPTED })
  @ApiErrors(HttpStatus.UNPROCESSABLE_ENTITY)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: false })
  @HttpCode(HttpStatus.ACCEPTED)
  @AllowInactiveCompany()
  @RequirePermission(Fin21, Export)
  @Post('exports')
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: AuditExportInputDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string | undefined,
  ): Promise<IAuditExport> {
    return this.exports.create(user, dto.filter, dto.upToSeq, readIdempotencyKey(idempotencyKey));
  }

  @ApiEnvelope(AuditExportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin21, Export)
  @Get('exports/:id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IAuditExport> {
    return this.exports.findOne(user, id);
  }

  /** Step 5: the file; its first handing over writes the line "Xuất". */
  @ApiExcelFile()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin21, Export)
  @Get('exports/:id/file')
  async openFile(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    const { fileName, stream } = await this.exports.openFile(user, audit, id);
    return new StreamableFile(stream, {
      type: XLSX_CONTENT_TYPE,
      disposition: `attachment; filename="export.xlsx"; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }
}
