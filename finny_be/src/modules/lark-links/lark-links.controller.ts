import {
  EAuditModule,
  EPermissionAction,
  ILarkLinkCandidate,
  ILarkLinkStart,
  ILarkLinkStatus,
  ILarkUnlinkResult,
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  LarkLinkCandidateResponseDto,
  LarkLinkConfirmationDto,
  LarkLinkReturnDto,
  LarkLinkStartResponseDto,
  LarkLinkStatusResponseDto,
  LarkUnlinkDto,
  LarkUnlinkResultResponseDto,
} from './dto/lark-link.dto';
import { LarkLinkingService } from './lark-linking.service';

const { Fin04 } = EAuditModule;
const { Delete } = EPermissionAction;

/**
 * "Liên kết tài khoản Lark" (FIN-04 UC-03). What a user does to their own link needs no cell of
 * the matrix, only to be signed in; someone who resigned everywhere is kept out by the guard of
 * every route. Starting a round and removing the link ask for the password again.
 */
@ApiTags('lark-link')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@Controller()
export class LarkLinksController {
  constructor(private readonly linking: LarkLinkingService) {}

  @ApiEnvelope(LarkLinkStatusResponseDto)
  @Get('me/lark-link')
  findOwn(@CurrentUser() user: IAuthUser): Promise<ILarkLinkStatus> {
    return this.linking.findStatus(user.id);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LarkLinkStartResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @ConfirmPassword()
  @Post('me/lark-link/start')
  start(@CurrentUser() user: IAuthUser): Promise<ILarkLinkStart> {
    return this.linking.start(user);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LarkLinkCandidateResponseDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT)
  @Post('me/lark-link/return')
  receive(
    @CurrentUser() user: IAuthUser,
    @Body() { code, state }: LarkLinkReturnDto,
  ): Promise<ILarkLinkCandidate> {
    return this.linking.receive(user, code, state);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LarkLinkStatusResponseDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT)
  @Post('me/lark-link/confirm')
  confirm(
    @CurrentUser() user: IAuthUser,
    @Body() { token }: LarkLinkConfirmationDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ILarkLinkStatus> {
    return this.linking.confirm(user, token, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LarkUnlinkResultResponseDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT)
  @ConfirmPassword()
  @Post('me/lark-link/remove')
  removeOwn(
    @CurrentUser() user: IAuthUser,
    @Body() { shouldLogoutPhones = false }: LarkUnlinkDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ILarkUnlinkResult> {
    return this.linking.removeOwn(user, shouldLogoutPhones, audit);
  }

  /**
   * FIN-01 "Luồng gỡ liên kết Lark": needs Delete of FIN-04, asks for no password, and runs for
   * an account of an inactive company too, as locking does (QT-16.3 b).
   */
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LarkUnlinkResultResponseDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin04, Delete)
  @AllowInactiveCompany()
  @Post('users/:id/lark-link/remove')
  removeFor(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { shouldLogoutPhones = false }: LarkUnlinkDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ILarkUnlinkResult> {
    return this.linking.removeFor(user, id, shouldLogoutPhones, audit);
  }
}
