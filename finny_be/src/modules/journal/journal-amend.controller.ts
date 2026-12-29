import {
  EAuditModule,
  EPermissionAction,
  IAmendedJournalEntry,
  IDEMPOTENCY_KEY_HEADER,
  IJournalAmendCheck,
  IJournalAttachment,
  IJournalEntryAttachments,
  IJournalEntryDetail,
  IJournalRevision,
  IJournalRevisionDetail,
  IReversedJournalEntry,
} from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  AmendJournalEntryDto,
  AttachJournalFilesDto,
  CancelJournalEntryDto,
  DetachJournalFileDto,
  JournalAmendCheckQueryDto,
  ReverseJournalEntryDto,
  UpdateJournalAttachmentDto,
} from './dto/journal-amend-input.dto';
import {
  AmendedJournalEntryResponseDto,
  JournalAmendCheckResponseDto,
  JournalEntryAttachmentsResponseDto,
  JournalRevisionDetailResponseDto,
  JournalRevisionResponseDto,
  ReversedJournalEntryResponseDto,
} from './dto/journal-amend-response.dto';
import {
  JournalAttachmentResponseDto,
  JournalEntryDetailResponseDto,
} from './dto/journal-entry-response.dto';
import { JournalAmendCheckService } from './journal-amend-check.service';
import { JournalAmendService } from './journal-amend.service';
import { JournalAttachmentsService } from './journal-attachments.service';
import { readIdempotencyKey } from './journal-entries.controller';
import { JournalReversalService } from './journal-reversal.service';
import { JournalRevisionsService } from './journal-revisions.service';

const { Fin13 } = EAuditModule;
const ID_PARAM = new ParseUUIDPipe();
const BINARY = { type: 'string', format: 'binary' } as const;

/**
 * FIN-13 G3: a posted entry corrected (UC 4.5): amended in place, cancelled, reversed, its history
 * of revisions, and the files of an entry. The guard checks one cell of the column "Quyền"; a
 * route whose cell depends on the status of the entry (the files) checks it in its service.
 */
@ApiTags('journal-entries')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('journal-entries')
export class JournalAmendController {
  constructor(
    private readonly checks: JournalAmendCheckService,
    private readonly amendments: JournalAmendService,
    private readonly reversals: JournalReversalService,
    private readonly revisions: JournalRevisionsService,
    private readonly attachments: JournalAttachmentsService,
  ) {}

  /** 3.1: whether the entry may be amended, cancelled or reversed now, and why not. */
  @ApiEnvelope(JournalAmendCheckResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/amend-check')
  amendCheck(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Query() query: JournalAmendCheckQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IJournalAmendCheck> {
    return this.checks.check(user, id, query.version, audit, path);
  }

  /** 3.2: amended in place (QT-19, QT-25, QT-63). */
  @ApiEnvelope(AmendedJournalEntryResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Post(':id/amend')
  amend(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: AmendJournalEntryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IAmendedJournalEntry> {
    return this.amendments.amend(user, id, dto, audit);
  }

  /** 3.3: cancelled (QT-28). */
  @ApiEnvelope(JournalEntryDetailResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Post(':id/cancel')
  cancel(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: CancelJournalEntryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IJournalEntryDetail> {
    return this.amendments.cancel(user, id, dto, audit);
  }

  /** 3.4: the reversal made and posted in one go (QT-21, QT-23). */
  @ApiEnvelope(ReversedJournalEntryResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @ApiHeader({ name: IDEMPOTENCY_KEY_HEADER, required: false })
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Post(':id/reversal')
  reverse(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: ReverseJournalEntryDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string | undefined,
    @AuditContext() audit: IAuditContext,
  ): Promise<IReversedJournalEntry> {
    return this.reversals.reverse(user, id, dto, readIdempotencyKey(idempotencyKey), audit);
  }

  /** 3.5: "Lịch sử sửa", newest first (QT-29). */
  @ApiEnvelope(JournalRevisionResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/revisions')
  revisionList(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
  ): Promise<IJournalRevision[]> {
    return this.revisions.list(user, id);
  }

  /** 3.6: "Xem bản chụp". */
  @ApiEnvelope(JournalRevisionDetailResponseDto)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/revisions/:revisionNo')
  revision(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Param('revisionNo', ParseIntPipe) revisionNo: number,
  ): Promise<IJournalRevisionDetail> {
    return this.revisions.read(user, id, revisionNo);
  }

  /** 3.7: files attached. The cell depends on the status: checked in the service. */
  @ApiEnvelope(JournalEntryAttachmentsResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Post(':id/attachments')
  attach(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: AttachJournalFilesDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IJournalEntryAttachments> {
    return this.attachments.attach({ user, audit, path }, id, dto);
  }

  /** 3.8: a file detached; a numbered entry keeps it, marked as detached. */
  @ApiEnvelope(JournalEntryAttachmentsResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Post(':id/attachments/:attachmentId/remove')
  detach(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Param('attachmentId', ID_PARAM) attachmentId: string,
    @Body() dto: DetachJournalFileDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IJournalEntryAttachments> {
    return this.attachments.detach({ user, audit, path }, id, attachmentId, dto);
  }

  /** 3.9: one file, opened in the browser or downloaded; every download is logged. */
  @ApiOkResponse({
    description: 'The file itself',
    content: {
      'application/pdf': { schema: BINARY },
      'image/*': { schema: BINARY },
      'application/octet-stream': { schema: BINARY },
    },
  })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id/attachments/:attachmentId/file')
  async openFile(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Param('attachmentId', ID_PARAM) attachmentId: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    const file = await this.attachments.open(user, id, attachmentId, audit);
    return new StreamableFile(file.bytes, {
      type: file.contentType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    });
  }

  /** 3.10: the category and the note of a file, by the version of the file. */
  @ApiEnvelope(JournalAttachmentResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Patch(':id/attachments/:attachmentId')
  describeFile(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Param('attachmentId', ID_PARAM) attachmentId: string,
    @Body() dto: UpdateJournalAttachmentDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IJournalAttachment> {
    return this.attachments.describe({ user, audit, path }, id, attachmentId, dto);
  }
}
