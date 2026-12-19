import { EStoredFilePurpose, IApprovalRequest, IUploadedStoredFile } from '@finny/shared';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { FileUploadsService } from '../files/file-uploads.service';
import { UploadRoute } from '../files/upload-route.decorator';
import { ApprovalsService } from './approvals.service';
import {
  ApprovalAccessResponseDto,
  ApprovalDecisionDto,
  ApprovalResponseDto,
} from './dto/approval.dto';

/**
 * "Quản trị › Xác nhận của Tổng giám đốc" (FIN-21 UC 4.9). Not tied to the working company: a
 * decider or a requester acts on a request of any company (4.9 bước 4). Who may see or act is
 * decided per request; nobody else learns it exists.
 */
@ApiTags('approvals')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('approvals')
export class ApprovalsController {
  constructor(
    private readonly approvals: ApprovalsService,
    private readonly uploads: FileUploadsService,
  ) {}

  /** FIN-21 4.9 bước 2: evidence for a request; the route that sends it checks its module. */
  @UploadRoute()
  upload(
    @UploadedFile() file: IUploadedFile | undefined,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUploadedStoredFile> {
    return this.uploads.upload(
      user,
      file,
      { purpose: EStoredFilePurpose.ApprovalEvidence, module: null },
      { context, path },
    );
  }

  @ApiEnvelope(ApprovalAccessResponseDto)
  @Get('access')
  async access(@CurrentUser() user: IAuthUser): Promise<{ isVisible: boolean }> {
    return { isVisible: await this.approvals.isVisibleTo(user.id) };
  }

  @ApiEnvelope(ApprovalResponseDto, { isArray: true })
  @Get()
  findAll(@CurrentUser() user: IAuthUser): Promise<IApprovalRequest[]> {
    return this.approvals.findAll(user);
  }

  @ApiEnvelope(ApprovalResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IApprovalRequest> {
    return this.approvals.findOne(user, id);
  }

  @ApiOkResponse({ description: 'The bytes of an evidence file' })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id/files/:fileId')
  async readFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<StreamableFile> {
    const file = await this.approvals.readFile(user, id, fileId);
    return new StreamableFile(file.bytes, {
      type: file.contentType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    });
  }

  /** 4.9 bước 6: asked again for the CEO's password (FIN-02 mục 2.3 dòng 13). */
  @ApiEnvelope(ApprovalResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @ConfirmPassword()
  @Post(':id/approve')
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IApprovalRequest> {
    return this.approvals.approve(user, id, context);
  }

  @ApiEnvelope(ApprovalResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/reject')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApprovalDecisionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IApprovalRequest> {
    return this.approvals.reject(user, id, dto.note, context);
  }

  @ApiEnvelope(ApprovalResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/withdraw')
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IApprovalRequest> {
    return this.approvals.withdraw(user, id, context);
  }
}
