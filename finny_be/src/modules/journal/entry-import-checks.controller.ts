import {
  EAuditModule,
  ENTRY_IMPORT_FILE_FIELD,
  ENTRY_IMPORT_MAX_FILE_BYTES,
  EPermissionAction,
  IEntryImportCheckRef,
  IEntryImportErrorFile,
  TEntryImportCheckAnswer,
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
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { UploadTooLargeInterceptor } from '../files/upload-too-large.interceptor';
import {
  EntryImportCheckAnswerResponseDto,
  EntryImportCheckRefResponseDto,
  EntryImportErrorFileResponseDto,
} from './dto/entry-import-response.dto';
import { EntryImportChoicesDto } from './dto/entry-import.dto';
import { EntryImportCheckService } from './entry-import-check.service';
import { EntryImportDownloadsService } from './entry-import-downloads.service';
import {
  composeEntryImportTemplate,
  ENTRY_IMPORT_TEMPLATE_FILE_NAME,
} from './entry-import-template';
import { ApiExcelFile, toExcelResponse } from './excel-response';

const { Fin13 } = EAuditModule;

/** Reading 10,000 rows is heavy: far more than anyone needs in a minute. */
const UPLOAD_LIMIT = { default: { limit: 20, ttl: 60_000 } };
/** The page asks again after every choice made on it. */
const REVIEW_LIMIT = { default: { limit: 60, ttl: 60_000 } };
/** The file is read again from the store each time. */
const DOWNLOAD_LIMIT = { default: { limit: 20, ttl: 60_000 } };

/** FIN-13 UC 4.17 bước 1 to 3: a file of entries and its check, until an import is made of it. */
@ApiTags('entry-imports')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('entry-imports')
export class EntryImportChecksController {
  constructor(
    private readonly checks: EntryImportCheckService,
    private readonly downloads: EntryImportDownloadsService,
  ) {}

  /** The template to fill in. */
  @ApiExcelFile()
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Get('template')
  async openTemplate(): Promise<StreamableFile> {
    return toExcelResponse({
      fileName: ENTRY_IMPORT_TEMPLATE_FILE_NAME,
      bytes: await composeEntryImportTemplate(),
    });
  }

  /** "Nhập": keeps a file that can be read, for its check to be opened. Makes nothing of it yet. */
  @ApiEnvelope(EntryImportCheckRefResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(
    HttpStatus.PAYLOAD_TOO_LARGE,
    HttpStatus.UNPROCESSABLE_ENTITY,
    HttpStatus.SERVICE_UNAVAILABLE,
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: [ENTRY_IMPORT_FILE_FIELD],
      properties: { [ENTRY_IMPORT_FILE_FIELD]: { type: 'string', format: 'binary' } },
    },
  })
  @Throttle(UPLOAD_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @UseInterceptors(
    UploadTooLargeInterceptor,
    FileInterceptor(ENTRY_IMPORT_FILE_FIELD, {
      limits: { fileSize: ENTRY_IMPORT_MAX_FILE_BYTES, files: 1 },
    }),
  )
  @Post('checks')
  openCheck(
    @CurrentUser() user: IAuthUser,
    @UploadedFile() file: IUploadedFile | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IEntryImportCheckRef> {
    return this.checks.open({ user, audit, path }, file);
  }

  /** "Màn hình kiểm" with the choices made so far; the service checks who may see it. */
  @ApiEnvelope(EntryImportCheckAnswerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.SERVICE_UNAVAILABLE)
  @Throttle(REVIEW_LIMIT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Post('checks/:id/review')
  review(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() choices: EntryImportChoicesDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<TEntryImportCheckAnswer> {
    return this.checks.review({ user, audit, path }, id, choices);
  }

  /** "Tải tệp lỗi": the rows of the documents that are left out with these choices. */
  @ApiEnvelope(EntryImportErrorFileResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.SERVICE_UNAVAILABLE)
  @Throttle(DOWNLOAD_LIMIT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Post('checks/:id/error-rows')
  openErrorRows(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() choices: EntryImportChoicesDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IEntryImportErrorFile> {
    return this.downloads.openCheckErrorRows({ user, audit, path }, id, choices);
  }
}
