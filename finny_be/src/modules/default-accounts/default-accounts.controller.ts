import { EAuditModule, EPermissionAction, IDefaultAccount } from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { ExpectedVersionDto } from '../../common/dto/expected-version.dto';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { DefaultAccountReadsService } from './default-account-reads.service';
import { DefaultAccountWritesService } from './default-account-writes.service';
import {
  DefaultAccountInputDto,
  DefaultAccountQueryDto,
  DefaultAccountResponseDto,
  UpdateDefaultAccountDto,
} from './dto/default-account.dto';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Tài khoản ngầm định" (FIN-02 UC 4.12): the shared rows and the working company's own
 * (QT-01). There is no delete route: a row is stopped instead (R41).
 */
@ApiTags('default-accounts')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('default-accounts')
export class DefaultAccountsController {
  constructor(
    private readonly reads: DefaultAccountReadsService,
    private readonly writes: DefaultAccountWritesService,
  ) {}

  @ApiEnvelope(DefaultAccountResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(
    @Query() query: DefaultAccountQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IDefaultAccount[]> {
    return this.reads.findAll(workingCompanyOf(user), query);
  }

  @ApiEnvelope(DefaultAccountResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: DefaultAccountInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IDefaultAccount> {
    return this.writes.create(dto, context);
  }

  @ApiEnvelope(DefaultAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDefaultAccountDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IDefaultAccount> {
    return this.writes.update(id, dto, context);
  }

  @ApiEnvelope(DefaultAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IDefaultAccount> {
    return this.writes.deactivate(id, expectedUpdatedAt, context);
  }

  @ApiEnvelope(DefaultAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IDefaultAccount> {
    return this.writes.reactivate(id, expectedUpdatedAt, context);
  }
}
