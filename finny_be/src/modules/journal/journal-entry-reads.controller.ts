import {
  EAuditModule,
  EPermissionAction,
  IBookRate,
  ICancelledEntriesPrint,
  IJournalEntryCopy,
  IJournalEntryListItem,
  IJournalEntryPrint,
  IJournalHistoryEntry,
  IPartnerTerms,
  IPostingSuggestions,
  IUploadedJournalFile,
  JOURNAL_ATTACHMENT_FILE_FIELD,
  JOURNAL_ATTACHMENT_MAX_BYTES,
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
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { BookPrintService } from './book-print.service';
import {
  CancelledEntriesPrintDto,
  CancelledEntriesPrintResponseDto,
  JournalEntryPrintDto,
  JournalEntryPrintResponseDto,
} from './dto/book-print.dto';
import {
  BookRateResponseDto,
  JournalEntryCopyResponseDto,
  JournalEntryListItemResponseDto,
  JournalHistoryEntryResponseDto,
  PartnerTermsResponseDto,
  PostingSuggestionsResponseDto,
  UploadedJournalFileResponseDto,
} from './dto/journal-entry-reads-response.dto';
import {
  BookRateQueryDto,
  JournalEntryCopyQueryDto,
  JournalEntryListQueryDto,
  PartnerTermsInputDto,
  PostingSuggestionQueryDto,
} from './dto/journal-entry-reads.dto';
import {
  IJournalUploadedFile,
  JournalAttachmentUploadService,
} from './journal-attachment-upload.service';
import { JournalBookRateService } from './journal-book-rate.service';
import { JournalEntryCopyService } from './journal-entry-copy.service';
import { JournalEntryListService } from './journal-entry-list.service';
import { JournalHistoryService } from './journal-history.service';
import { PartnerTermsService } from './partner-terms.service';
import { PostingSuggestionsService } from './posting-suggestions.service';

const { Fin13 } = EAuditModule;
const ID_PARAM = new ParseUUIDPipe();

/**
 * FIN-13 journal entries, the reads around the form and the books: the list of the entries off the
 * books (4.2), what fills the form (1.5, 1.7, 1.8), the upload of a voucher file (1.9), the prints
 * and the history of an entry (4.4).
 *
 * `JournalModule` lists this controller before `JournalEntriesController`: Express tries the routes
 * in the order they are added, and `GET /journal-entries/:id` there would otherwise take
 * `posting-suggestions` and `book-rate` for an id and refuse them.
 */
@ApiTags('journal-entries')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('journal-entries')
export class JournalEntryReadsController {
  constructor(
    private readonly lists: JournalEntryListService,
    private readonly prints: BookPrintService,
    private readonly copies: JournalEntryCopyService,
    private readonly suggestions: PostingSuggestionsService,
    private readonly bookRates: JournalBookRateService,
    private readonly partnerTerms: PartnerTermsService,
    private readonly uploads: JournalAttachmentUploadService,
    private readonly histories: JournalHistoryService,
  ) {}

  /** 4.2: the tab "Bút toán nháp và đã hủy". */
  @ApiEnvelope(JournalEntryListItemResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get()
  list(
    @CurrentUser() user: IAuthUser,
    @Query() query: JournalEntryListQueryDto,
  ): Promise<PaginatedResult<IJournalEntryListItem>> {
    return this.lists.list(user, query);
  }

  /**
   * UC 4.7 bước 10: "In" of the tab, the cancelled entries of a fiscal year. Each print is a line of
   * the audit log.
   */
  @ApiEnvelope(CancelledEntriesPrintResponseDto)
  @ApiErrors(HttpStatus.UNPROCESSABLE_ENTITY)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @AllowInactiveCompany()
  @Post('cancelled-prints')
  printCancelled(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CancelledEntriesPrintDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICancelledEntriesPrint> {
    return this.prints.printCancelled(user, dto, audit);
  }

  /** 1.7: the guard checks View; the service asks for Create or Update. */
  @ApiEnvelope(PostingSuggestionsResponseDto)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get('posting-suggestions')
  suggest(
    @CurrentUser() user: IAuthUser,
    @Query() query: PostingSuggestionQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IPostingSuggestions> {
    return this.suggestions.suggest({ user, audit, path }, query);
  }

  /** 1.8: the guard checks View; the service asks for Create, Update or AmendPosted. */
  @ApiEnvelope(BookRateResponseDto)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get('book-rate')
  bookRate(
    @CurrentUser() user: IAuthUser,
    @Query() query: BookRateQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IBookRate> {
    return this.bookRates.readBookRate({ user, audit, path }, query);
  }

  /**
   * The days of credit the form fills due dates in with. Nothing is saved: the partners go in the
   * body because an entry can name hundreds. The guard checks View; the service asks for Create,
   * Update or AmendPosted.
   */
  @ApiEnvelope(PartnerTermsResponseDto, { isArray: true })
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Post('partner-terms')
  readPartnerTerms(
    @CurrentUser() user: IAuthUser,
    @Body() dto: PartnerTermsInputDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IPartnerTerms[]> {
    return this.partnerTerms.read({ user, audit, path }, dto);
  }

  /**
   * 1.9: one file of 20 MB at most, kept to be attached when an entry is saved; a larger one is
   * refused with 413 before it is read whole. The guard checks View; the service asks for Create,
   * Update, Post or AmendPosted.
   */
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: [JOURNAL_ATTACHMENT_FILE_FIELD],
      properties: { [JOURNAL_ATTACHMENT_FILE_FIELD]: { type: 'string', format: 'binary' } },
    },
  })
  @ApiEnvelope(UploadedJournalFileResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.PAYLOAD_TOO_LARGE)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @UseInterceptors(
    FileInterceptor(JOURNAL_ATTACHMENT_FILE_FIELD, {
      limits: { fileSize: JOURNAL_ATTACHMENT_MAX_BYTES, files: 1 },
    }),
  )
  @Post('attachments/upload')
  upload(
    @CurrentUser() user: IAuthUser,
    @UploadedFile() file: IJournalUploadedFile | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUploadedJournalFile> {
    return this.uploads.upload({ user, audit, path }, file);
  }

  /** 1.5: the form of a new entry filled from this one (QT-77). */
  @ApiEnvelope(JournalEntryCopyResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Get(':id/copy-template')
  copyTemplate(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Query() query: JournalEntryCopyQueryDto,
  ): Promise<IJournalEntryCopy> {
    return this.copies.readCopy(user, id, query.copyKind);
  }

  /**
   * UC 4.2 bước 10, UC 4.7 bước 9: "In phiếu kế toán", of an entry of any status. Each print is a
   * line of the audit log.
   */
  @ApiEnvelope(JournalEntryPrintResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @AllowInactiveCompany()
  @Post(':id/prints')
  print(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: JournalEntryPrintDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IJournalEntryPrint> {
    return this.prints.printEntry(user, id, dto, audit);
  }

  /** 4.4: what happened to the entry, newest first. */
  @ApiEnvelope(JournalHistoryEntryResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/history')
  history(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
  ): Promise<IJournalHistoryEntry[]> {
    return this.histories.readHistory(user, id);
  }
}
