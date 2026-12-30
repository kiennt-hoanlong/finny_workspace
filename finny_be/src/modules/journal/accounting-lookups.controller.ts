import {
  EAuditModule,
  EPermissionAction,
  IAccountingLookups,
  IBookFilterLookups,
  IEmployeeLookup,
} from '@finny/shared';
import { Controller, Get, HttpStatus, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AccountingLookupsService } from './accounting-lookups.service';
import {
  AccountingLookupsResponseDto,
  BookFilterLookupsResponseDto,
  EmployeeLookupResponseDto,
} from './dto/accounting-lookups-response.dto';
import { EmployeeLookupQueryDto } from './dto/employee-lookup-query.dto';

/**
 * What the entry form and the filters of the books choose from. For View of FIN-13 at the working
 * company: neither FIN-02 nor the employee records of FIN-01 need be open to the caller (FIN-01
 * QT-26.1e b).
 */
@ApiTags('accounting')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@RequireAccountingPermission(EAuditModule.Fin13, EPermissionAction.View)
@Controller('accounting/lookups')
export class AccountingLookupsController {
  constructor(private readonly lookups: AccountingLookupsService) {}

  @ApiEnvelope(AccountingLookupsResponseDto)
  @Get()
  read(@CurrentUser() user: IAuthUser): Promise<IAccountingLookups> {
    return this.lookups.read(user);
  }

  @ApiEnvelope(BookFilterLookupsResponseDto)
  @Get('book-filters')
  readBookFilters(@CurrentUser() user: IAuthUser): Promise<IBookFilterLookups> {
    return this.lookups.readBookFilters(user);
  }

  @ApiEnvelope(EmployeeLookupResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.BAD_REQUEST)
  @Get('employees')
  searchEmployees(
    @CurrentUser() user: IAuthUser,
    @Query() query: EmployeeLookupQueryDto,
  ): Promise<IEmployeeLookup[]> {
    return this.lookups.searchEmployees(user, query);
  }
}
