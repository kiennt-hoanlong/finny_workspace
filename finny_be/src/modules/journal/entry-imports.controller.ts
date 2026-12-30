import {
  EAuditModule,
  EPermissionAction,
  ICancelledEntryImport,
  IEntryImport,
  IEntryImportDetail,
  IEntryImportErrorFile,
  IEntryImportIssue,
  IEntryImportListEntry,
  IMadeEntryImport,
  IPostedEntryImport,
} from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  CancelledEntryImportResponseDto,
  EntryImportDetailResponseDto,
  EntryImportIssueResponseDto,
  EntryImportListEntryResponseDto,
  EntryImportResponseDto,
  MadeEntryImportResponseDto,
  PostedEntryImportResponseDto,
} from './dto/entry-import-detail-response.dto';
import { EntryImportErrorFileResponseDto } from './dto/entry-import-response.dto';
import {
  CancelEntryImportDto,
  CreateEntryImportDto,
  DeleteEntryImportDto,
  EntryImportPageQueryDto,
  PostEntryImportDto,
} from './dto/entry-import.dto';
import { EntryImportCreateService } from './entry-import-create.service';
import { EntryImportDownloadsService } from './entry-import-downloads.service';
import { EntryImportIssuesService } from './entry-import-issues.service';
import { EntryImportMarksService } from './entry-import-marks.service';
import { EntryImportPostingService } from './entry-import-posting.service';
import { EntryImportReadsService } from './entry-import-reads.service';
import { EntryImportRemovalService } from './entry-import-removal.service';
import { ApiExcelFile, toExcelResponse } from './excel-response';

const { Fin13 } = EAuditModule;

/** Reading 10,000 rows and writing their entries is heavy: far more than anyone needs. */
const HEAVY_LIMIT = { default: { limit: 20, ttl: 60_000 } };

/** FIN-13 UC 4.17: "Bút toán nhập bù", the journal of the old MISA books. */
@ApiTags('entry-imports')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('entry-imports')
export class EntryImportsController {
  constructor(
    private readonly reads: EntryImportReadsService,
    private readonly creates: EntryImportCreateService,
    private readonly downloads: EntryImportDownloadsService,
    private readonly marks: EntryImportMarksService,
    private readonly issues: EntryImportIssuesService,
    private readonly postings: EntryImportPostingService,
    private readonly removals: EntryImportRemovalService,
  ) {}

  /** The imports of the working company, newest first. */
  @ApiEnvelope(EntryImportResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get()
  list(
    @CurrentUser() user: IAuthUser,
    @Query() query: EntryImportPageQueryDto,
  ): Promise<PaginatedResult<IEntryImport>> {
    return this.reads.list(user, query);
  }

  /** "Lập bút toán Nháp". Adding rows to a draft asks for "Sửa" too; the service checks that. */
  @ApiEnvelope(MadeEntryImportResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.SERVICE_UNAVAILABLE)
  @Throttle(HEAVY_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreateEntryImportDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IMadeEntryImport> {
    return this.creates.create({ user, audit, path }, dto);
  }

  @ApiEnvelope(EntryImportDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<IEntryImportDetail> {
    return this.reads.readDetail(user, id);
  }

  /** The entries of an import, in the order of the file. */
  @ApiEnvelope(EntryImportListEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/entries')
  listEntries(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EntryImportPageQueryDto,
  ): Promise<PaginatedResult<IEntryImportListEntry>> {
    return this.reads.listEntries(user, id, query);
  }

  /**
   * "Dòng cần bổ sung trước khi ghi sổ": what keeps its drafts from being posted, as they are. Every
   * one of them is checked again for each page.
   */
  @ApiEnvelope(EntryImportIssueResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Throttle(HEAVY_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/issues')
  listIssues(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: EntryImportPageQueryDto,
  ): Promise<PaginatedResult<IEntryImportIssue>> {
    return this.issues.list(user, id, query);
  }

  /** "Ghi sổ lần nhập": the drafts that can be posted are, the others stay. */
  @ApiEnvelope(PostedEntryImportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @HttpCode(HttpStatus.OK)
  @Throttle(HEAVY_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Post(':id/post')
  post(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PostEntryImportDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IPostedEntryImport> {
    return this.postings.post({ user, audit, path }, id, dto);
  }

  /** "Xóa lần nhập": an import none of whose entries was ever posted, with its drafts. */
  @ApiNoContentResponse({ description: 'Deleted' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @Throttle(HEAVY_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Delete(':id')
  remove(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: DeleteEntryImportDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<void> {
    return this.removals.remove({ user, audit, path }, id, dto);
  }

  /** "Hủy lần nhập": its entries in the books are cancelled, all or none, its drafts deleted. */
  @ApiEnvelope(CancelledEntryImportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Throttle(HEAVY_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelEntryImportDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<ICancelledEntryImport> {
    return this.removals.cancel({ user, audit, path }, id, dto);
  }

  /** The file as sent, for whoever may import or post; the service checks which. */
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
    return toExcelResponse(await this.downloads.openFile({ user, audit, path }, id));
  }

  /** "Tải tệp lỗi", for the same people. */
  @ApiEnvelope(EntryImportErrorFileResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.SERVICE_UNAVAILABLE)
  @Throttle(HEAVY_LIMIT)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/error-rows')
  openErrorRows(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IEntryImportErrorFile> {
    return this.downloads.openErrorRows({ user, audit, path }, id);
  }

  /** "Đã kiểm, bỏ dấu", on the page of a draft. */
  @ApiNoContentResponse({ description: 'Dismissed' })
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Update)
  @Post('marks/:id/dismiss')
  dismissMark(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<void> {
    return this.marks.dismiss({ user, audit, path }, id);
  }
}
