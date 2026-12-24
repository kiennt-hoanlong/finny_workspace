import {
  EAccountingPolicyKey,
  EAuditModule,
  EPermissionAction,
  IAccountingPolicyYear,
} from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { ApplyPolicyYearDto, PolicyYearResponseDto, UpdatePolicyChoiceDto } from './dto/policy.dto';
import { PolicyReadsService } from './policy-reads.service';
import { PolicyWritesService } from './policy-writes.service';

const { Fin02 } = EAuditModule;
const { View, ChangePolicy } = EPermissionAction;

/**
 * "Danh mục › Chính sách kế toán › Lựa chọn chính sách" (FIN-02 UC 4.7) of a fiscal year of the
 * working company. Changing needs "Đổi chính sách", not "Sửa" (QT-63 c, 4a).
 */
@ApiTags('accounting-policies')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('accounting-policies')
export class AccountingPoliciesController {
  constructor(
    private readonly reads: PolicyReadsService,
    private readonly writes: PolicyWritesService,
  ) {}

  @ApiEnvelope(PolicyYearResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get(':fiscalYearId')
  findYear(
    @Param('fiscalYearId', ParseUUIDPipe) fiscalYearId: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountingPolicyYear> {
    return this.reads.findYear(workingCompanyOf(user), fiscalYearId);
  }

  @ApiEnvelope(PolicyYearResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, ChangePolicy)
  @Post(':fiscalYearId/apply')
  apply(
    @Param('fiscalYearId', ParseUUIDPipe) fiscalYearId: string,
    @Body() dto: ApplyPolicyYearDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountingPolicyYear> {
    return this.writes.apply(user, fiscalYearId, dto, context);
  }

  @ApiEnvelope(PolicyYearResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, ChangePolicy)
  @Patch(':fiscalYearId/:key')
  update(
    @Param('fiscalYearId', ParseUUIDPipe) fiscalYearId: string,
    @Param('key', new ParseEnumPipe(EAccountingPolicyKey)) key: EAccountingPolicyKey,
    @Body() dto: UpdatePolicyChoiceDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountingPolicyYear> {
    return this.writes.update(user, fiscalYearId, key, dto, context);
  }
}
