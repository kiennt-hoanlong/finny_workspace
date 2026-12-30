import { EAuditModule, EPermissionAction, IFileRecords } from '@finny/shared';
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
  Put,
  StreamableFile,
  UploadedFile,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { UploadRoute } from '../files/upload-route.decorator';
import { AttachPartnerFileDto } from './dto/attach-partner-file.dto';
import {
  FileRecordsResponseDto,
  PartnerAttachmentResponseDto,
  UploadedPartnerFileResponseDto,
} from './dto/partner-attachment-response.dto';
import { UpdatePartnerAttachmentDto } from './dto/update-partner-attachment.dto';
import { PartnerAccessGuard } from './partner-access.service';
import { IPartnerAttachmentView, IUploadedPartnerFileView } from './partner-attachment.view';
import { PartnerAttachmentsService } from './partner-attachments.service';

const { Fin03 } = EAuditModule;
const { View, Update } = EPermissionAction;
const BINARY = { type: 'string', format: 'binary' } as const;

/**
 * "Tệp đính kèm" of a partner (FIN-21 UC-05 to UC-07): attaching, editing and taking off need the
 * Update cell of FIN-03, seeing and opening the View cell (QT-19 d).
 */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partners')
export class PartnerAttachmentsController {
  constructor(private readonly attachments: PartnerAttachmentsService) {}

  /** One file, of any kind: `duplicateOf` asks what to do with one kept already (UC-05 A2). */
  @UploadRoute({ answer: UploadedPartnerFileResponseDto, takesMany: true })
  @RequirePermission(Fin03, Update)
  upload(
    @UploadedFile() file: IUploadedFile | undefined,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUploadedPartnerFileView> {
    return this.attachments.upload(user, file, { context, path });
  }

  /** In the order they were attached. */
  @ApiEnvelope(PartnerAttachmentResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin03, View)
  @Get(':id/attachments')
  findAll(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerAttachmentView[]> {
    return this.attachments.findAll(id);
  }

  /**
   * One upload at a time, so that a file refused keeps none of the others off. `409 PARTNER_MERGED`;
   * `409 PARTNER_FILE_ALREADY_ATTACHED` for a file the partner holds; `409
   * PARTNER_FILE_NOT_ATTACHABLE` for one that is not the caller's to attach.
   */
  @ApiEnvelope(PartnerAttachmentResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin03, Update)
  @Post(':id/attachments')
  attach(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AttachPartnerFileDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerAttachmentView> {
    return this.attachments.attach(id, dto, user, context);
  }

  @ApiEnvelope(PartnerAttachmentResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin03, Update)
  @Put(':id/attachments/:attachmentId')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Body() dto: UpdatePartnerAttachmentDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerAttachmentView> {
    return this.attachments.update(id, attachmentId, dto, context);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The file is off the partner, and still in the store' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin03, Update)
  @Delete(':id/attachments/:attachmentId')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.attachments.remove(id, attachmentId, context);
  }

  /** The file, shown in the browser or saved. */
  @ApiOkResponse({
    description: 'The file itself',
    content: {
      'application/pdf': { schema: BINARY },
      'image/*': { schema: BINARY },
      'application/octet-stream': { schema: BINARY },
    },
  })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin03, View)
  @Get(':id/attachments/:attachmentId/file')
  async open(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
  ): Promise<StreamableFile> {
    const { bytes, fileName, contentType } = await this.attachments.open(id, attachmentId);
    return new StreamableFile(bytes, {
      type: contentType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  /** "Đang gắn với N bản ghi": the records that hold the file, as the caller may view them. */
  @ApiEnvelope(FileRecordsResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin03, View)
  @Get(':id/attachments/:attachmentId/records')
  findRecords(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IFileRecords> {
    return this.attachments.findRecords(id, attachmentId, user);
  }
}
