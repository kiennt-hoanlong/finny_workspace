import {
  EAuditModule,
  EControlSettingKey,
  EPermissionAction,
  IControlSettings,
} from '@finny/shared';
import { Body, Controller, Get, HttpStatus, Param, ParseEnumPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { ControlSettingsService } from './control-settings.service';
import {
  ChangeCeoOptionDto,
  ChangeControlSettingDto,
  ControlSettingsResponseDto,
} from './dto/control-setting.dto';

const { Fin02 } = EAuditModule;
const { View, ChangePolicy } = EPermissionAction;

/**
 * "Tham số kiểm soát" and "Lựa chọn của Tổng giám đốc" of the working company (FIN-02 UC 4.7).
 * A CEO option asks only the View cell, which keeps the working company and its status checked;
 * whether the caller is a CEO there is the service's question (QT-88 b).
 */
@ApiTags('control-settings')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('control-settings')
export class ControlSettingsController {
  constructor(private readonly settings: ControlSettingsService) {}

  @ApiEnvelope(ControlSettingsResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(@CurrentUser() user: IAuthUser): Promise<IControlSettings> {
    return this.settings.findAll(user);
  }

  @ApiEnvelope(ControlSettingsResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, ChangePolicy)
  @Patch('parameters/:key')
  changeParameter(
    @Param('key', new ParseEnumPipe(EControlSettingKey)) key: EControlSettingKey,
    @Body() dto: ChangeControlSettingDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IControlSettings> {
    return this.settings.changeParameter(user, key, dto, context);
  }

  @ApiEnvelope(ControlSettingsResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, View)
  @Patch('ceo-options/:key')
  changeCeoOption(
    @Param('key', new ParseEnumPipe(EControlSettingKey)) key: EControlSettingKey,
    @Body() dto: ChangeCeoOptionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IControlSettings> {
    return this.settings.changeCeoOption(user, key, dto, context);
  }
}
