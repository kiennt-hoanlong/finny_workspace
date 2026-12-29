import {
  EAuditModule,
  EPermissionAction,
  IDepartment,
  IDepartmentSaved,
  IDepartmentFormOptions,
  IDepartmentTree,
  IRecordHistoryEntry,
} from '@finny/shared';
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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireHrWrite } from '../../common/decorators/require-hr-write.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { RecordHistoryEntryResponseDto } from '../audit-log/dto/record-history-entry-response.dto';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { DepartmentStatusService } from './department-status.service';
import { DepartmentTreeService } from './department-tree.service';
import { DepartmentWritesService } from './department-writes.service';
import { CreateDepartmentDto } from './dto/create-department.dto';
import {
  DepartmentFormOptionsResponseDto,
  DepartmentResponseDto,
  DepartmentSavedResponseDto,
  DepartmentTreeResponseDto,
} from './dto/department-response.dto';
import { UpdateDepartmentDto } from './dto/update-department.dto';

const { Fin01Hr } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Phòng ban" (FIN-01 UC 4.7): the departments of the working company. Reading needs View of the
 * FIN-01-HR row there; a write needs its cell and no administrator role anywhere (QT-31.6). A
 * department of another company is not found.
 */
@ApiTags('departments')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('departments')
export class DepartmentsController {
  constructor(
    private readonly tree: DepartmentTreeService,
    private readonly writes: DepartmentWritesService,
    private readonly statuses: DepartmentStatusService,
  ) {}

  @ApiEnvelope(DepartmentTreeResponseDto)
  @RequirePermission(Fin01Hr, View)
  @Get()
  findTree(@CurrentUser() user: IAuthUser): Promise<IDepartmentTree> {
    return this.tree.findTree(user);
  }

  @ApiEnvelope(DepartmentFormOptionsResponseDto)
  @RequirePermission(Fin01Hr, View)
  @Get('form-options')
  findCreateOptions(@CurrentUser() user: IAuthUser): Promise<IDepartmentFormOptions> {
    return this.tree.findCreateOptions(user);
  }

  @ApiEnvelope(DepartmentFormOptionsResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(Fin01Hr, View)
  @Get(':id/form-options')
  findEditOptions(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<IDepartmentFormOptions> {
    return this.tree.findEditOptions(user, id, audit);
  }

  @ApiEnvelope(RecordHistoryEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01Hr, View)
  @Get(':id/history')
  findHistory(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.tree.findHistory(user, id, query);
  }

  @ApiEnvelope(DepartmentSavedResponseDto, { status: HttpStatus.CREATED })
  @RequireHrWrite(Create)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreateDepartmentDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IDepartmentSaved> {
    return this.writes.create(user, dto, audit);
  }

  @ApiEnvelope(DepartmentSavedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireHrWrite(Update)
  @Patch(':id')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDepartmentDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IDepartmentSaved> {
    return this.writes.update(user, id, dto, audit);
  }

  /**
   * Step 5, the moment "Ngừng dùng" is pressed: 5a and 5c are answered before the question is asked.
   * Changes nothing.
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The department may stop: ask for the confirmation' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireHrWrite(Remove)
  @Post(':id/deactivate/checks')
  checkDeactivation(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.statuses.checkDeactivation(user, id, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(DepartmentResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireHrWrite(Remove)
  @Post(':id/deactivate')
  deactivate(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<IDepartment> {
    return this.statuses.deactivate(user, id, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(DepartmentResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireHrWrite(Remove)
  @Post(':id/reactivate')
  reactivate(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<IDepartment> {
    return this.statuses.reactivate(user, id, audit);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The department is deleted' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireHrWrite(Remove)
  @Delete(':id')
  remove(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.statuses.remove(user, id, audit);
  }
}
