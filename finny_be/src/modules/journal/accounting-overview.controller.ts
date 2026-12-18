import { EAuditModule, EPermissionAction, IAccountingOverview } from '@finny/shared';
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AccountingOverviewService } from './accounting-overview.service';
import { AccountingOverviewResponseDto } from './dto/accounting-overview-response.dto';

/**
 * The "Kế toán" page (FIN-13 UC 4.7 bước 12). For View of FIN-13 at the working company, and
 * refused to whoever holds the administrator role (mục 2.1).
 */
@ApiTags('accounting')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@Controller('accounting')
export class AccountingOverviewController {
  constructor(private readonly overview: AccountingOverviewService) {}

  @ApiEnvelope(AccountingOverviewResponseDto)
  @RequireAccountingPermission(EAuditModule.Fin13, EPermissionAction.View)
  @Get('overview')
  read(@CurrentUser() user: IAuthUser): Promise<IAccountingOverview> {
    return this.overview.read(user);
  }
}
