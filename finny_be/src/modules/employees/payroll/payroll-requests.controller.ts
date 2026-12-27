import {
  EAuditModule,
  EPermissionAction,
  IPayrollApproval,
  IPayrollRequestRow,
  IPendingApprovalRow,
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AllowResigned } from '../../../common/decorators/allow-resigned.decorator';
import { AuditContext } from '../../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../../common/swagger/api-envelope.decorator';
import { workingCompanyOf } from '../employee-access.service';
import { ListPayrollRequestsQueryDto } from './dto/list-payroll-requests-query.dto';
import {
  PayrollApprovalResponseDto,
  PayrollRequestRowResponseDto,
  PendingApprovalRowResponseDto,
} from './dto/payroll-request-response.dto';
import { RejectPayrollRequestDto } from './dto/reject-payroll-request.dto';
import { PayrollRequestDecisionsService } from './payroll-request-decisions.service';
import { PayrollRequestReadsService } from './payroll-request-reads.service';

const { Fin01Hr } = EAuditModule;
const { View } = EPermissionAction;

/**
 * Payroll account requests as "Nhân viên" and the approvers see them (FIN-01 UC 4.8, sequence
 * diagram 9). Nobody sends or withdraws one here (2b): the owner does on "Hồ sơ của tôi"
 * (`MyPayrollRequestsController`). A valid confirmer decides them from any working company,
 * without a cell (QT-44.7 f); confirming asks for the password again (QT-03b).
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
    private readonly decisions: PayrollRequestDecisionsService,
    private readonly reads: PayrollRequestReadsService,
  ) {}

  /** Step 5: every request of a record, in any state. */
  @ApiEnvelope(PayrollRequestRowResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01Hr, View)
  @Get('employees/:id/payroll-requests')
  findForRecord(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { status }: ListPayrollRequestsQueryDto,
  ): Promise<IPayrollRequestRow[]> {
    return this.reads.findForRecord(user, workingCompanyOf(user), id, status);
  }

  /** "Đề nghị chờ tôi duyệt" (Bảng 3.8). */
  @ApiEnvelope(PendingApprovalRowResponseDto, { isArray: true })
  @Get('payroll-requests/pending-for-me')
  findPendingForMe(@CurrentUser() user: IAuthUser): Promise<IPendingApprovalRow[]> {
    return this.reads.findPendingForMe(user);
  }

  /** Steps 1, 2: the dialog, for a valid confirmer only (D1a). Opening it is logged. */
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
  @AllowResigned()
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

  /**
   * Step 3, the moment "Xác nhận" is pressed: D3b, D3c, D3f, D3g are answered before the password
   * is asked for. Changes nothing.
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request may be confirmed: ask for the password' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Post('payroll-requests/:id/approve/checks')
  checkApproval(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.decisions.checkApproval(user, id, audit);
  }

  /** Steps 3, 4: the password again (QT-03b); the first decision wins (D3b). */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The request is confirmed' })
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

  /** Step 3, D3a: a reason is required. */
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
