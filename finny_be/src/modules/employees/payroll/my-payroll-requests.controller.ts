import {
  BANK_DOCUMENT_MAX_BYTES,
  IApproverStatus,
  IPayrollRequestRow,
  ISubmittedPayrollRequest,
  IUploadedStoredFile,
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
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNoContentResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AllowResigned } from '../../../common/decorators/allow-resigned.decorator';
import { AuditContext } from '../../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../../common/swagger/api-envelope.decorator';
import { UploadedFileResponseDto } from '../../../storage/uploaded-file-response.dto';
import { IUploadedFile } from './bank-documents.service';
import { DocumentTooLargeInterceptor } from './document-too-large.interceptor';
import { ListMyPayrollRequestsQueryDto } from './dto/list-my-payroll-requests-query.dto';
import {
  ApproverStatusResponseDto,
  PayrollRequestRowResponseDto,
  SubmittedPayrollRequestResponseDto,
} from './dto/payroll-request-response.dto';
import { SubmitPayrollRequestDto } from './dto/submit-payroll-request.dto';
import { MyPayrollRequestsService } from './my-payroll-requests.service';
import { IPayrollRequestDraft } from './payroll-request-submissions.service';

const DOCUMENTS = 'payroll-documents';
const REQUESTS = 'payroll-requests';

/** Each upload is held in memory up to 20 MB: fewer per minute than the global limit. */
const UPLOAD_THROTTLE = { default: { limit: 20, ttl: 60_000 } };

const toDraft = (dto: SubmitPayrollRequestDto): IPayrollRequestDraft => ({
  ...dto,
  documentId: dto.documentId || null,
});

/**
 * The payroll account requests an employee sends for their own record on "Hồ sơ của tôi" (FIN-01
 * UC 4.2, UC 4.8 sending steps 1 to 5, sequence diagrams 9 and 11). No cell of the permission
 * matrix is asked for and the working company plays no part (QT-33, QT-44.2 a): every route acts
 * on a record linked to the caller's own account, at whatever company, and on nothing else.
 */
@ApiTags('profile')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@Controller('me')
export class MyPayrollRequestsController {
  constructor(private readonly requests: MyPayrollRequestsService) {}

  /** Đ2h: a PDF or a photo of 20 MB at most, attached to a request when it is sent. */
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiEnvelope(UploadedFileResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.PAYLOAD_TOO_LARGE, HttpStatus.SERVICE_UNAVAILABLE)
  @UseInterceptors(
    DocumentTooLargeInterceptor,
    FileInterceptor('file', { limits: { fileSize: BANK_DOCUMENT_MAX_BYTES, files: 1 } }),
  )
  @Throttle(UPLOAD_THROTTLE)
  @AllowResigned()
  @Post(DOCUMENTS)
  upload(
    @CurrentUser() user: IAuthUser,
    @UploadedFile() file: IUploadedFile | undefined,
    @AuditContext() audit: IAuditContext,
  ): Promise<IUploadedStoredFile> {
    return this.requests.upload(user, file, { audit, path: `/me/${DOCUMENTS}` });
  }

  /**
   * Step 2, before the password: every refusal (Đ2a to Đ2e, Đ2h) and warning (Đ2f, Đ2g) sending
   * would answer. Writes nothing, so the password is asked for once, last.
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request may be sent as it is' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @AllowResigned()
  @Post(`${REQUESTS}/checks`)
  check(
    @CurrentUser() user: IAuthUser,
    @Body() dto: SubmitPayrollRequestDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.requests.check(user, toDraft(dto), { audit, path: `/me/${REQUESTS}/checks` });
  }

  /** Steps 1, 2: "Đề nghị nhập", "Đề nghị đổi" or "Đề nghị bỏ" (QT-03b). */
  @ApiEnvelope(SubmittedPayrollRequestResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @ConfirmPassword()
  @AllowResigned()
  @Post(REQUESTS)
  submit(
    @CurrentUser() user: IAuthUser,
    @Body() dto: SubmitPayrollRequestDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ISubmittedPayrollRequest> {
    return this.requests.submit(user, toDraft(dto), { audit, path: `/me/${REQUESTS}` });
  }

  /** Step 5 (Bảng 3.8): every request of one of my records, in any state, newest first. */
  @ApiEnvelope(PayrollRequestRowResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND)
  @AllowResigned()
  @Get(REQUESTS)
  findForRecord(
    @CurrentUser() user: IAuthUser,
    @Query() { employeeId, ...filter }: ListMyPayrollRequestsQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IPayrollRequestRow[]> {
    return this.requests.findForRecord(user, employeeId, filter, {
      audit,
      path: `/me/${REQUESTS}`,
    });
  }

  /** UC 4.2 "Mô tả ngắn": whether the account menu shows "Đề nghị chờ tôi duyệt". */
  @ApiEnvelope(ApproverStatusResponseDto)
  @Get('approver-status')
  findApproverStatus(@CurrentUser() user: IAuthUser): Promise<IApproverStatus> {
    return this.requests.findApproverStatus(user);
  }

  /** Step 3: only its sender, while it waits (QT-44.6 c, Đ3a). */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request is withdrawn' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @AllowResigned()
  @Post(`${REQUESTS}/:id/withdraw`)
  withdraw(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.requests.withdraw(user, id, { audit, path: `/me/${REQUESTS}/${id}/withdraw` });
  }
}
