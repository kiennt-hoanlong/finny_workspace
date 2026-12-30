import { EAuditModule, EPermissionAction, ICodedRef, IPartnerCompanySetting } from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CodedRefResponseDto } from '../../common/swagger/coded-ref-response.dto';
import { PartnerCompanySettingResponseDto } from './dto/partner-company-setting-response.dto';
import { UpdatePartnerCompanySettingDto } from './dto/update-partner-company-setting.dto';
import {
  PartnerAccessGuard,
  PartnerAccessService,
  TPartnerAccessRequest,
} from './partner-access.service';
import { PartnerCompanySettingsService } from './partner-company-settings.service';

/**
 * "Thiết lập theo pháp nhân" of the partner page. A row is a company's own: seeing it and editing
 * it take the cells the caller holds at that company, not at the working one (QT-19 b).
 */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partners/:id/company-settings')
export class PartnerCompanySettingsController {
  constructor(
    private readonly settingsService: PartnerCompanySettingsService,
    private readonly access: PartnerAccessService,
  ) {}

  /** A row per company where the caller holds View on FIN-03, in the order of the codes. */
  @ApiEnvelope(PartnerCompanySettingResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get()
  findAll(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IPartnerCompanySetting[]> {
    return this.settingsService.findAll(id, user);
  }

  /** What the two account boxes offer (Bảng 4.7): for who may save the row, whoever the partner. */
  @ApiEnvelope(CodedRefResponseDto, { isArray: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get(':companyId/accounts')
  async findAccounts(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Req() request: TPartnerAccessRequest,
    @CurrentUser() user: IAuthUser,
  ): Promise<ICodedRef[]> {
    await this.access.assert(request, user, EPermissionAction.Update, companyId);
    return this.settingsService.findAccounts(companyId);
  }

  /**
   * UC 4.7: the Update cell at the company of the row; an administrator never. 409
   * PARTNER_OLD_BALANCE_LEFT asks first (3d): sent again with `acknowledgeOldBalances`, it saves.
   */
  @ApiEnvelope(PartnerCompanySettingResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Put(':companyId')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: UpdatePartnerCompanySettingDto,
    @Req() request: TPartnerAccessRequest,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerCompanySetting> {
    await this.access.assert(request, user, EPermissionAction.Update, companyId);
    return this.settingsService.update(id, companyId, dto, context);
  }
}
