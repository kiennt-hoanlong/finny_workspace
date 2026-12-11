import {
  BANK_DOCUMENT_MAX_BYTES,
  EAuditModule,
  EPermissionAction,
  IEmployeeDocument,
  IPayrollApproval,
  IPayrollRequestRow,
  IPendingApprovalRow,
  ISubmittedPayrollRequest,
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
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { AuditContext } from '../../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequireEmployeeWrite } from '../../../common/decorators/require-hr-write.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../../common/swagger/api-envelope.decorator';
import { EmployeeDocumentResponseDto } from '../dto/employee-response.dto';
import { workingCompanyOf } from '../employee-access.service';
import { BankDocumentsService, IUploadedFile } from './bank-documents.service';
import { DocumentTooLargeInterceptor } from './document-too-large.interceptor';
import { ListPayrollRequestsQueryDto } from './dto/list-payroll-requests-query.dto';
import {
  PayrollApprovalResponseDto,
  PayrollRequestRowResponseDto,
  PendingApprovalRowResponseDto,
  SubmittedPayrollRequestResponseDto,
} from './dto/payroll-request-response.dto';
import { RejectPayrollRequestDto } from './dto/reject-payroll-request.dto';
import { SubmitPayrollRequestDto } from './dto/submit-payroll-request.dto';
import { PayrollRequestDecisionsService } from './payroll-request-decisions.service';
import { PayrollRequestReadsService } from './payroll-request-reads.service';
import { PayrollRequestSubmissionsService } from './payroll-request-submissions.service';

const { Fin01Hr } = EAuditModule;
const { View, Update } = EPermissionAction;

/**
 * Payroll account requests (FIN-01 UC 4.8, sequence diagram 9). HR of the record's company sends
 * and withdraws them from "Nhân viên"; an approver of the fixed role decides them from any working
 * company, without a cell (QT-44.7 f). Each decision asks for the password again (QT-03b).
 */
@ApiTags('payroll-requests')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller()
export class PayrollRequestsController {
  constructor(
    private readonly documents: BankDocumentsService,
    private readonly submissions: PayrollRequestSubmissionsService,
    private readonly decisions: PayrollRequestDecisionsService,
    private readonly reads: PayrollRequestReadsService,
  ) {}

  /** Đ2h: a PDF or a photo of 20 MB at most, attached to a request when it is sent. */
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ApiEnvelope(EmployeeDocumentResponseDto, { status: HttpStatus.CREATED })
  @RequireEmployeeWrite(Update)
  @UseInterceptors(
    DocumentTooLargeInterceptor,
    FileInterceptor('file', { limits: { fileSize: BANK_DOCUMENT_MAX_BYTES, files: 1 } }),
  )
  @Post('employee-documents')
  upload(
    @CurrentUser() user: IAuthUser,
    @UploadedFile() file: IUploadedFile | undefined,
  ): Promise<IEmployeeDocument> {
    return this.documents.upload(user, file);
  }

  /** Đ5: every request of a record, in any state. */
  @ApiEnvelope(PayrollRequestRowResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01Hr, View)
  @Get('employees/:id/payroll-requests')
  findForRecord(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { status }: ListPayrollRequestsQueryDto,
  ): Promise<IPayrollRequestRow[]> {
    return this.reads.findForRecord(workingCompanyOf(user), id, status);
  }

  /** Steps 1, 2: "Đề nghị nhập", "Đề nghị đổi" or "Đề nghị bỏ". */
  @ApiEnvelope(SubmittedPayrollRequestResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @ConfirmPassword()
  @Post('employees/:id/payroll-requests')
  submit(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitPayrollRequestDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ISubmittedPayrollRequest> {
    return this.submissions.submit(
      user,
      workingCompanyOf(user),
      { ...dto, employeeId: id, documentId: dto.documentId || null },
      audit,
    );
  }

  /** Step 3: only its sender, while it waits (QT-44.6). */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request is withdrawn' })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Post('payroll-requests/:id/withdraw')
  withdraw(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.submissions.withdraw(user, workingCompanyOf(user), id, audit);
  }

  /** "Đề nghị chờ tôi duyệt" (Bảng 3.8). */
  @ApiEnvelope(PendingApprovalRowResponseDto, { isArray: true })
  @Get('payroll-requests/pending-for-me')
  findPendingForMe(@CurrentUser() user: IAuthUser): Promise<IPendingApprovalRow[]> {
    return this.reads.findPendingForMe(user);
  }

  /** D1, D2: the approval dialog, for a valid approver only (D1a). Opening it is logged. */
  @ApiEnvelope(PayrollApprovalResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get('payroll-requests/:id')
  findApproval(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<IPayrollApproval> {
    return this.reads.findApproval(user, id, audit);
  }

  /** QT-44.2 g: the bank document, opened inside Finny only. Each opening is logged. */
  @ApiOkResponse({ description: 'The file itself (PDF or image)' })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get('payroll-requests/:id/document')
  async openDocument(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    const { bytes, fileName, contentType } = await this.reads.openDocument(user, id, audit);
    return new StreamableFile(bytes, {
      type: contentType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  /** D3, D4: the password again (QT-03b); the first decision wins (D3b). */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request is approved' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @ConfirmPassword()
  @Post('payroll-requests/:id/approve')
  approve(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.decisions.approve(user, id, audit);
  }

  /** D3, D3a: a reason is required. */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request is rejected' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Post('payroll-requests/:id/reject')
  reject(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { reason }: RejectPayrollRequestDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.decisions.reject(user, id, reason, audit);
  }
}
