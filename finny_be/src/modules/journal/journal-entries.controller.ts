import {
  EAuditModule,
  EPermissionAction,
  IDEMPOTENCY_KEY_HEADER,
  IDEMPOTENCY_KEY_MAX_LENGTH,
  IJournalEntryDetail,
  IJournalEntryPreview,
  INextDocumentNumber,
  IPostedJournalEntry,
  ISavedJournalEntry,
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
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  CreateJournalEntryDto,
  PreviewJournalEntryDto,
  JournalEntryVersionDto,
  NextDocumentNumberQueryDto,
  UpdateJournalEntryDto,
} from './dto/journal-entry-input.dto';
import {
  JournalEntryDetailResponseDto,
  JournalEntryPreviewResponseDto,
  NextDocumentNumberResponseDto,
  PostedJournalEntryResponseDto,
  SavedJournalEntryResponseDto,
} from './dto/journal-entry-response.dto';
import { JournalDraftService } from './journal-draft.service';
import { JournalEntryPreviewService } from './journal-entry-preview.service';
import { JournalEntryReadService } from './journal-entry-read.service';
import { journalEntryErrors } from './journal-entry.errors';

const { Fin13 } = EAuditModule;
const ID_PARAM = new ParseUUIDPipe();

/** Api-catalogue section 0: a key sent again answers the entry the first request made. */
export const readIdempotencyKey = (raw: string | undefined): string | null => {
  const key = raw?.trim() ?? '';
  if (key.length > IDEMPOTENCY_KEY_MAX_LENGTH) {
    throw journalEntryErrors.rejected(
      `${IDEMPOTENCY_KEY_HEADER}: at most ${IDEMPOTENCY_KEY_MAX_LENGTH} characters`,
    );
  }
  return key === '' ? null : key;
};

/**
 * FIN-13 journal entries: the draft made, changed, deleted, checked and posted (UC 4.2, 4.4), and
 * the page of one entry (UC 4.7). The guard checks the cell of the column "Quyền" of the
 * catalogue; a route open to one cell of several checks them in its service.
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
export class JournalEntriesController {
  constructor(
    private readonly drafts: JournalDraftService,
    private readonly previews: JournalEntryPreviewService,
    private readonly reads: JournalEntryReadService,
  ) {}

  /**
   * 1.1: a new draft; `post: true` posts it right after (5.3). A key sent again with the same entry
   * is answered as the first time. Another content is saved over that draft, at the version
   * `replacesVersion` says it is at; without one it is refused, 409 `JOURNAL_ENTRY_ALREADY_MADE`.
   */
  @ApiEnvelope(SavedJournalEntryResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: false })
  @RequireAccountingPermission(Fin13, EPermissionAction.Create)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreateJournalEntryDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<ISavedJournalEntry> {
    return this.drafts.create({ user, audit, path }, dto, readIdempotencyKey(idempotencyKey));
  }

  /** 1.4: what saving would find, without saving. */
  @ApiEnvelope(JournalEntryPreviewResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Post('validate')
  validate(
    @CurrentUser() user: IAuthUser,
    @Body() dto: PreviewJournalEntryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IJournalEntryPreview> {
    return this.previews.validate({ user, audit, path }, dto);
  }

  /** 1.6: the document number the form shows. */
  @ApiEnvelope(NextDocumentNumberResponseDto)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get('next-document-number')
  nextDocumentNumber(
    @CurrentUser() user: IAuthUser,
    @Query() query: NextDocumentNumberQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<INextDocumentNumber> {
    return this.previews.nextDocumentNumber({ user, audit, path }, query);
  }

  /** 4.3: the page of one entry. */
  @ApiEnvelope(JournalEntryDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id')
  read(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
  ): Promise<IJournalEntryDetail> {
    return this.reads.readDetail(user, id);
  }

  /** 1.2: the whole draft at the version read; `post: true` as 1.1. */
  @ApiEnvelope(SavedJournalEntryResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.Update)
  @Put(':id')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: UpdateJournalEntryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<ISavedJournalEntry> {
    return this.drafts.update({ user, audit, path }, id, dto);
  }

  /** 1.3: a draft deleted (QT-20). */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The draft, its lines and its file links are deleted' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, EPermissionAction.Delete)
  @Delete(':id')
  async remove(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: JournalEntryVersionDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<void> {
    await this.drafts.remove({ user, audit, path }, id, dto.version);
  }

  /**
   * 2.1: a saved draft posted (UC 4.4). Sent again by whoever posted it, while nothing has changed the
   * entry since, it is answered as the first time (FIN-01 mục 6 dòng 7 and 12).
   */
  @ApiEnvelope(PostedJournalEntryResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Post(':id/post')
  post(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: JournalEntryVersionDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IPostedJournalEntry> {
    return this.drafts.post({ user, audit }, { id, version: dto.version });
  }
}
