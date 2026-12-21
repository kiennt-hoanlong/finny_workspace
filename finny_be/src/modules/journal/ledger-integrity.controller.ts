import { EAuditModule, EPermissionAction, ILedgerIntegrity } from '@finny/shared';
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { LedgerIntegrityResponseDto } from './dto/balance-reconciliation-response.dto';
import { LedgerIncidentsService } from './ledger-incidents.service';

/** Apart from the books under /ledger, which have their own controller. */
@ApiTags('ledger')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@Controller('ledger/integrity')
export class LedgerIntegrityController {
  constructor(private readonly incidents: LedgerIncidentsService) {}

  /** 7.6: whether the books can be trusted, for the notice above every book. Holds no amount. */
  @ApiEnvelope(LedgerIntegrityResponseDto)
  @RequireAccountingPermission(EAuditModule.Fin13, EPermissionAction.View)
  @Get()
  read(@CurrentUser() user: IAuthUser): Promise<ILedgerIntegrity> {
    return this.incidents.readIntegrity(workingCompanyOf(user));
  }
}
