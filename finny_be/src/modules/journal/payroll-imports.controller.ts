import {
  EAuditModule,
  EPermissionAction,
  IDEMPOTENCY_KEY_HEADER,
  IPayrollImport,
  IPayrollImportDetail,
  IPayrollImportEntry,
  IPostedPayrollImport,
  PAYROLL_IMPORT_FILE_FIELD,
  PAYROLL_IMPORT_MAX_FILE_BYTES,
  PAYROLL_IMPORT_MONTH_FIELD,
} from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiHeader,
  ApiNoContentResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import {
  PayrollImportDetailResponseDto,
  PayrollImportEntryResponseDto,
  PayrollImportResponseDto,
  PostedPayrollImportResponseDto,
} from './dto/payroll-import-response.dto';
import {
  CancelPayrollImportDto,
  CreatePayrollImportDto,
  PayrollImportListQueryDto,
  PayrollImportVersionDto,
} from './dto/payroll-import.dto';
import { ApiExcelFile, toExcelResponse } from './excel-response';
import { readIdempotencyKey } from './journal-entries.controller';
import { PayrollFileTooLargeInterceptor } from './payroll-file-too-large.interceptor';
import { PayrollImportCreateService } from './payroll-import-create.service';
import { PayrollImportPostingService } from './payroll-import-posting.service';
import { PayrollImportReadsService } from './payroll-import-reads.service';
import { PayrollImportRemovalService } from './payroll-import-removal.service';
import { composePayrollTemplate, PAYROLL_TEMPLATE_FILE_NAME } from './payroll-import-template';

const { Fin13 } = EAuditModule;

/** Reading 5,000 rows and writing their entries is heavy: far more than anyone needs in a minute. */
const UPLOAD_LIMIT = { default: { limit: 20, ttl: 60_000 } };

/** FIN-13 UC 4.16: "Lương nhập bù", the payroll files of July 2025 to December 2026. */
@ApiTags('payroll-imports')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('payroll-imports')
export class PayrollImportsController {
  constructor(
    private readonly reads: PayrollImportReadsService,
    private readonly creates: PayrollImportCreateService,
    private readonly posting: PayrollImportPostingService,
    private readonly removal: PayrollImportRemovalService,
  ) {}

  /** 8.1. */
  @ApiEnvelope(PayrollImportResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get()
  list(
    @CurrentUser() user: IAuthUser,
    @Query() query: PayrollImportListQueryDto,
  ): Promise<PaginatedResult<IPayrollImport>> {
    return this.reads.list(user, query);
  }

  /** 8.2: the template to fill in. Before 8.4, whose path takes any one segment. */
  @ApiExcelFile()
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Get('template')
  async openTemplate(): Promise<StreamableFile> {
    return toExcelResponse({
      fileName: PAYROLL_TEMPLATE_FILE_NAME,
      bytes: await composePayrollTemplate(),
    });
  }

  /** 8.3: checks the file and saves a draft per employee, or refuses it whole. */
  @ApiEnvelope(PayrollImportResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: false })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: [PAYROLL_IMPORT_MONTH_FIELD, PAYROLL_IMPORT_FILE_FIELD],
      properties: {
        [PAYROLL_IMPORT_MONTH_FIELD]: { type: 'string', example: '2025-07' },
        [PAYROLL_IMPORT_FILE_FIELD]: { type: 'string', format: 'binary' },
      },
    },
  })
  @Throttle(UPLOAD_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @UseInterceptors(
    PayrollFileTooLargeInterceptor,
    FileInterceptor(PAYROLL_IMPORT_FILE_FIELD, {
      limits: { fileSize: PAYROLL_IMPORT_MAX_FILE_BYTES, files: 1 },
    }),
  )
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @UploadedFile() file: IUploadedFile | undefined,
    @Body() { salaryMonth }: CreatePayrollImportDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IPayrollImport> {
    return this.creates.create(
      { user, audit, path },
      { salaryMonth, file, idempotencyKey: readIdempotencyKey(idempotencyKey) },
    );
  }

  /** 8.4. */
  @ApiEnvelope(PayrollImportDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IPayrollImportDetail> {
    return this.reads.readDetail(user, id);
  }

  /** 8.9: the entries of an import, by employee code. */
  @ApiEnvelope(PayrollImportEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/entries')
  listEntries(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PayrollImportListQueryDto,
  ): Promise<PaginatedResult<IPayrollImportEntry>> {
    return this.reads.listEntries(user, id, query);
  }

  /** 8.5: whoever may import or post opens it; the service checks which (QT-82 i). */
  @ApiExcelFile()
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/file')
  async openFile(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<StreamableFile> {
    return toExcelResponse(await this.reads.openFile({ user, audit, path }, id));
  }

  /** 8.6: every entry of the import into the books, or none. */
  @ApiEnvelope(PostedPayrollImportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Post(':id/post')
  post(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { version }: PayrollImportVersionDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IPostedPayrollImport> {
    return this.posting.post({ user, audit, path }, id, version);
  }

  /** 8.7: an import not posted, with its drafts. */
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Delete(':id')
  remove(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { version }: PayrollImportVersionDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<void> {
    return this.removal.remove({ user, audit, path }, id, version);
  }

  /** 8.8: a posted import, every entry still in the books. */
  @ApiEnvelope(PayrollImportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelPayrollImportDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IPayrollImport> {
    return this.removal.cancel({ user, audit, path }, id, dto);
  }
}
