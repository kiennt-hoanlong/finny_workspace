import {
  CONFIRM_PASSWORD_HEADER,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  IRecordHistoryEntry,
  IRoleMatrix,
  IRoleMatrixPage,
  IRoleMatrixPreview,
  IRoleMatrixSaved,
} from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { ConfirmPassword } from '../../common/decorators/confirm-password.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireGroupAdministrator } from '../../common/decorators/require-group-administrator.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { RecordHistoryEntryResponseDto } from '../audit-log/dto/record-history-entry-response.dto';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import {
  RoleMatrixPageResponseDto,
  RoleMatrixPreviewResponseDto,
  RoleMatrixResponseDto,
  RoleMatrixSavedResponseDto,
  SaveRoleMatrixDto,
  UpdateRoleDto,
} from './dto/role-matrix.dto';
import { RoleDefinitionsService } from './role-definitions.service';
import { RoleMatrixService } from './role-matrix.service';

const ROLE_PARAM = new ParseEnumPipe(ECompanyRole);

/**
 * "Vai trò và quyền" (FIN-01 UC 4.11). Anyone with the View cell of FIN-01 reads it; only an
 * administrator at the root company changes the matrix or a role (QT-32), and a saved matrix
 * asks for the caller's password (QT-03b). There is no route that adds or deletes a role (QT-24).
 */
@ApiTags('roles')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('roles')
export class RolesController {
  constructor(
    private readonly matrix: RoleMatrixService,
    private readonly definitions: RoleDefinitionsService,
  ) {}

  @ApiEnvelope(RoleMatrixPageResponseDto)
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
  @Get()
  findPage(@CurrentUser() user: IAuthUser): Promise<IRoleMatrixPage> {
    return this.matrix.findPage(user);
  }

  @ApiEnvelope(RoleMatrixResponseDto)
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
  @Get(':role/matrix')
  findMatrix(
    @CurrentUser() user: IAuthUser,
    @Param('role', ROLE_PARAM) role: ECompanyRole,
  ): Promise<IRoleMatrix> {
    return this.matrix.findMatrix(user, role);
  }

  /** UC 4.11 step 7: the edits of the name, the description and the cells of the role. */
  @ApiEnvelope(RecordHistoryEntryResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
  @Get(':role/history')
  findHistory(
    @Param('role', ROLE_PARAM) role: ECompanyRole,
    @Query() query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.definitions.findHistory(role, query);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(RoleMatrixPreviewResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireGroupAdministrator(EPermissionAction.Update)
  @Post(':role/matrix/preview')
  preview(
    @CurrentUser() user: IAuthUser,
    @Param('role', ROLE_PARAM) role: ECompanyRole,
    @Body() dto: SaveRoleMatrixDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IRoleMatrixPreview> {
    return this.matrix.preview(user, role, dto, audit);
  }

  @ApiEnvelope(RoleMatrixSavedResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @ApiHeader({
    name: CONFIRM_PASSWORD_HEADER,
    description: "The caller's own password, URI-encoded (FIN-01 QT-03b)",
  })
  @RequireGroupAdministrator(EPermissionAction.Update)
  @ConfirmPassword()
  @Put(':role/matrix')
  save(
    @CurrentUser() user: IAuthUser,
    @Param('role', ROLE_PARAM) role: ECompanyRole,
    @Body() dto: SaveRoleMatrixDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IRoleMatrixSaved> {
    return this.matrix.save(user, role, dto, { audit, path });
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The role has its new name and description' })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireGroupAdministrator(EPermissionAction.Update)
  @Patch(':role')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('role', ROLE_PARAM) role: ECompanyRole,
    @Body() dto: UpdateRoleDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.definitions.update(user, role, dto, audit);
  }
}
