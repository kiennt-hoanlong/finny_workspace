import { EAuditModule, EPermissionAction } from '@finny/shared';
import { UseGuards } from '@nestjs/common';
import { Req } from '@nestjs/common';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerBankAccountDto } from './dto/create-partner-bank-account.dto';
import { PartnerBankAccountResponseDto } from './dto/partner-bank-account-response.dto';
import { SavedPartnerBankAccountResponseDto } from './dto/saved-partner-bank-account-response.dto';
import { UpdatePartnerBankAccountDto } from './dto/update-partner-bank-account.dto';
import {
  PartnerAccessGuard,
  PartnerAccessService,
  TPartnerAccessRequest,
} from './partner-access.service';
import { IPartnerBankAccountView, ISavedPartnerBankAccountView } from './partner-bank-account.view';
import { PartnerBankAccountsService } from './partner-bank-accounts.service';

/** Adding and editing need the Update cell of FIN-03; deactivating and deleting, Delete (QT-19). */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partners/:id/bank-accounts')
export class PartnerBankAccountsController {
  constructor(
    private readonly bankAccountsService: PartnerBankAccountsService,
    private readonly access: PartnerAccessService,
  ) {}

  /**
   * The default account first, then those in use, the ones no longer in use last (UC 4.5 step 1),
   * each in the order they were added.
   */
  @ApiEnvelope(PartnerBankAccountResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get()
  findAll(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerBankAccountView[]> {
    return this.bankAccountsService.findAll(id);
  }

  @ApiEnvelope(SavedPartnerBankAccountResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Post()
  create(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePartnerBankAccountDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ISavedPartnerBankAccountView> {
    return this.bankAccountsService.create(id, dto, context);
  }

  @ApiEnvelope(SavedPartnerBankAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Patch(':accountId')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Body() dto: UpdatePartnerBankAccountDto,
    @CurrentUser() actor: IAuthUser,
    @Req() request: TPartnerAccessRequest,
    @AuditContext() context: IAuditContext,
  ): Promise<ISavedPartnerBankAccountView> {
    const { isActive, ...fields } = dto;
    // `expectedUpdatedAt` only guards the write: it needs no cell of its own.
    const edited = Object.keys(fields).filter((field) => field !== 'expectedUpdatedAt');
    if (isActive !== undefined) {
      await this.access.assert(request, actor, EPermissionAction.Delete);
    }
    if (isActive === undefined || edited.length > 0) {
      await this.access.assert(request, actor, EPermissionAction.Update);
    }
    return this.bankAccountsService.update(id, accountId, dto, context);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({
    description: 'The account is gone; the flag of a default account goes on (QT-07 c)',
  })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Delete)
  @Delete(':accountId')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.bankAccountsService.remove(id, accountId, context);
  }
}
