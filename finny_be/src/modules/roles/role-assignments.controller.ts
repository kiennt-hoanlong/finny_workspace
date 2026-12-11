import {
  CONFIRM_PASSWORD_HEADER,
  decodeConfirmPassword,
  EAuditModule,
  ECompanyRole,
  EPermissionAction,
  ICompanyRoles,
} from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CompanyRolesResponseDto } from './dto/company-roles-response.dto';
import { AssignRolesDto, RemoveRoleQueryDto } from './dto/role-assignment.dto';
import { RoleAssignmentsService } from './role-assignments.service';
import { RoleDirectoryService } from './role-directory.service';
import { RoleRemovalsService } from './role-removals.service';

const CONFIRM_HEADER = {
  name: CONFIRM_PASSWORD_HEADER,
  description: "The caller's own password, URI-encoded; needed for the seven roles of QT-46.1 b",
  required: false,
} as const;

/**
 * "Vai trò theo pháp nhân" on the user page (FIN-01 UC 4.9, 4.10). The guard asks for the View
 * cell at the working company; the service asks for the Update cell at the company of the
 * change, whatever company the session works in, and for the password when the role is one of
 * the seven of QT-46.1 b.
 */
@ApiTags('roles')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.TOO_MANY_REQUESTS,
)
@RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
@Controller('users/:id/company-roles')
export class RoleAssignmentsController {
  constructor(
    private readonly directory: RoleDirectoryService,
    private readonly assignments: RoleAssignmentsService,
    private readonly removals: RoleRemovalsService,
  ) {}

  @ApiEnvelope(CompanyRolesResponseDto, { isArray: true })
  @Get()
  findAll(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ICompanyRoles[]> {
    return this.directory.findCompanyRoles(user, id);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Every role of the save is assigned' })
  @ApiErrors(HttpStatus.CONFLICT)
  @ApiHeader(CONFIRM_HEADER)
  @Post(':companyId')
  assign(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() dto: AssignRolesDto,
    @Headers(CONFIRM_PASSWORD_HEADER) confirmPassword: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<void> {
    return this.assignments.assign(user, id, companyId, dto, {
      confirmPassword: decodeConfirmPassword(confirmPassword),
      audit,
      path,
    });
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The role is removed' })
  @ApiErrors(HttpStatus.CONFLICT)
  @ApiHeader(CONFIRM_HEADER)
  @Delete(':companyId/:role')
  remove(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Param('role', new ParseEnumPipe(ECompanyRole)) role: ECompanyRole,
    @Query() query: RemoveRoleQueryDto,
    @Headers(CONFIRM_PASSWORD_HEADER) confirmPassword: string | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<void> {
    return this.removals.remove(user, id, companyId, role, query, {
      confirmPassword: decodeConfirmPassword(confirmPassword),
      audit,
      path,
    });
  }
}
