import {
  EAuditModule,
  EPermissionAction,
  IMisaEntryDetail,
  IMisaEntryHistoryLine,
  IMisaEntryTaken,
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
  Put,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  MisaEntryDetailResponseDto,
  MisaEntryHistoryLineResponseDto,
  MisaEntryTakenResponseDto,
} from './dto/misa-version-response.dto';
import { EditMisaEntryDto, MisaEntryReadDto } from './dto/misa-version.dto';
import { MisaVersionFilesService } from './misa-version-files.service';
import { MisaVersionReadService } from './misa-version-read.service';
import { MisaVersionWriteService } from './misa-version-write.service';

const { Fin13 } = EAuditModule;
const ID_PARAM = new ParseUUIDPipe();
const BINARY = { type: 'string', format: 'binary' } as const;

/**
 * FIN-13 UC 4.18 and 4.20: an entry of the books in their MISA version, read by whoever reads the
 * books and written by whoever may amend a posted entry. No route adds an entry to that version or
 * takes one away.
 */
@ApiTags('misa-version')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('journal-entries/:id/misa-version')
export class MisaVersionController {
  constructor(
    private readonly reads: MisaVersionReadService,
    private readonly writes: MisaVersionWriteService,
    private readonly files: MisaVersionFilesService,
  ) {}

  @ApiEnvelope(MisaEntryDetailResponseDto)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get()
  detail(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
  ): Promise<IMisaEntryDetail> {
    return this.reads.readDetail(user, id);
  }

  /** "Sửa", in a locked period too (UC 4.18). */
  @ApiEnvelope(MisaEntryDetailResponseDto)
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Put()
  edit(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: EditMisaEntryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IMisaEntryDetail> {
    return this.writes.edit(user, id, dto, audit);
  }

  /** "Giữ bản đã sửa" (UC 4.20). */
  @ApiEnvelope(MisaEntryDetailResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Post('keep')
  keep(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: MisaEntryReadDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IMisaEntryDetail> {
    return this.writes.keep(user, id, dto, audit);
  }

  /** "Lấy theo version gốc" (UC 4.18, 4.20). */
  @ApiEnvelope(MisaEntryTakenResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, EPermissionAction.AmendPosted)
  @Post('take-original')
  takeOriginal(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: MisaEntryReadDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IMisaEntryTaken> {
    return this.writes.takeOriginal(user, id, dto, audit);
  }

  /** The changes made in this version, newest first; those of the original have their own route. */
  @ApiEnvelope(MisaEntryHistoryLineResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get('history')
  history(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
  ): Promise<IMisaEntryHistoryLine[]> {
    return this.reads.readHistory(user, id);
  }

  /** One file, opened in the browser or downloaded; every download is logged. */
  @ApiOkResponse({
    description: 'The file itself',
    content: {
      'application/pdf': { schema: BINARY },
      'image/*': { schema: BINARY },
      'application/octet-stream': { schema: BINARY },
    },
  })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get('attachments/:attachmentId/file')
  async openFile(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Param('attachmentId', ID_PARAM) attachmentId: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    const file = await this.files.open(user, id, attachmentId, audit);
    return new StreamableFile(file.bytes, {
      type: file.contentType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    });
  }
}
