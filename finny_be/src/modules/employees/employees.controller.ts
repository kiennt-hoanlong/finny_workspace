import {
  EAuditModule,
  EPermissionAction,
  IEmployeeDetail,
  IRehireRecorded,
  IResignationRecorded,
  IEmployeeFormOptions,
  IEmployeeListActions,
  IEmployeeListRow,
  IRecordHistoryEntry,
  IRevealedEmployeeField,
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
import { RequireEmployeeWrite } from '../../common/decorators/require-hr-write.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { RecordHistoryEntryResponseDto } from '../audit-log/dto/record-history-entry-response.dto';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { CreateEmployeeDto } from './dto/create-employee.dto';
import { CreatePriorLeaverDto } from './dto/create-prior-leaver.dto';
import { DeleteEmployeeQueryDto } from './dto/delete-employee-query.dto';
import {
  EmployeeDetailResponseDto,
  EmployeeFormOptionsResponseDto,
  EmployeeListActionsResponseDto,
  EmployeeListRowResponseDto,
  RehireRecordedResponseDto,
  ResignationRecordedResponseDto,
  RevealedEmployeeFieldResponseDto,
} from './dto/employee-response.dto';
import { EmployeeVersionQueryDto } from './dto/employee-version-query.dto';
import { ListEmployeesQueryDto } from './dto/list-employees-query.dto';
import { RecordResignationDto } from './dto/record-resignation.dto';
import { RehireDto } from './dto/rehire.dto';
import { RevealEmployeeFieldDto } from './dto/reveal-employee-field.dto';
import { UpdateEmployeeDto } from './dto/update-employee.dto';
import { EmployeeLifecycleService } from './employee-lifecycle.service';
import { EmployeeReadsService } from './employee-reads.service';
import { EmployeeWritesService } from './employee-writes.service';
import { PriorLeaverWritesService } from './prior-leaver-writes.service';

const { Fin01Hr } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Nhân viên" (FIN-01 UC 4.8): the employee records of the working company. Reading needs View of
 * the FIN-01-HR row there; a write needs the HR role there, its cell and no administrator role
 * anywhere (QT-23.1, QT-31.6). A record of another company is not found.
 */
@ApiTags('employees')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('employees')
export class EmployeesController {
  constructor(
    private readonly reads: EmployeeReadsService,
    private readonly writes: EmployeeWritesService,
    private readonly priorLeavers: PriorLeaverWritesService,
    private readonly lifecycle: EmployeeLifecycleService,
  ) {}

  @ApiEnvelope(EmployeeListRowResponseDto, { paginated: true })
  @RequirePermission(Fin01Hr, View)
  @Get()
  findPage(
    @CurrentUser() user: IAuthUser,
    @Query() query: ListEmployeesQueryDto,
  ): Promise<PaginatedResult<IEmployeeListRow>> {
    return this.reads.findPage(user, query);
  }

  @ApiEnvelope(EmployeeListActionsResponseDto)
  @RequirePermission(Fin01Hr, View)
  @Get('actions')
  findListActions(@CurrentUser() user: IAuthUser): Promise<IEmployeeListActions> {
    return this.reads.findListActions(user);
  }

  @ApiEnvelope(EmployeeFormOptionsResponseDto)
  @RequirePermission(Fin01Hr, View)
  @Get('form-options')
  findFormOptions(@CurrentUser() user: IAuthUser): Promise<IEmployeeFormOptions> {
    return this.reads.findFormOptions(user);
  }

  @ApiEnvelope(EmployeeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01Hr, View)
  @Get(':id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    return this.reads.findOne(user, id, audit);
  }

  @ApiEnvelope(RecordHistoryEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01Hr, View)
  @Get(':id/history')
  findHistory(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordHistoryQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.reads.findHistory(user, id, query, audit);
  }

  /** "Hiện" (QT-21a d f): HR or the chief accountant at the record's company, each time logged. */
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(RevealedEmployeeFieldResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01Hr, View)
  @Post(':id/reveal')
  reveal(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RevealEmployeeFieldDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IRevealedEmployeeField> {
    return this.reads.reveal(user, id, dto, audit);
  }

  /** Steps 2 to 5. No payroll account is typed here: its owner asks for one (step 4). */
  @ApiEnvelope(EmployeeDetailResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Create)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreateEmployeeDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    return this.writes.create(user, dto, audit);
  }

  /** Someone who left before the group used Finny (QT-43.8): resigned from the start, no account. */
  @ApiEnvelope(EmployeeDetailResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Create)
  @Post('prior-leavers')
  createPriorLeaver(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreatePriorLeaverDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    return this.priorLeavers.create(user, dto, audit);
  }

  @ApiEnvelope(EmployeeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Patch(':id')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEmployeeDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    return this.writes.update(user, id, dto, audit);
  }

  /** "Ghi nhận nghỉ việc" (biểu đồ 10, N1a to N1c): a record without a date yet. */
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(ResignationRecordedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Post(':id/resignation')
  recordResignation(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordResignationDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IResignationRecorded> {
    return this.lifecycle.recordResignation(user, id, dto, audit, 'recordResignation');
  }

  /** "Sửa ngày nghỉ việc" (QT-43.5): while the record still works. */
  @ApiEnvelope(ResignationRecordedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Patch(':id/resignation')
  changeResignation(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordResignationDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IResignationRecorded> {
    return this.lifecycle.recordResignation(user, id, dto, audit, 'changeResignation');
  }

  /** "Hủy nghỉ việc" (QT-43.5). */
  @ApiEnvelope(EmployeeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Delete(':id/resignation')
  cancelResignation(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { updatedAt }: EmployeeVersionQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    return this.lifecycle.cancelResignation(user, id, updatedAt, audit);
  }

  /** "Làm việc lại" and "Sửa ngày nghỉ ghi nhầm" (biểu đồ 17): a resigned record, no return date. */
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(RehireRecordedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Post(':id/rehire')
  rehire(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RehireDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IRehireRecorded> {
    return this.lifecycle.rehire(user, id, dto, audit, 'rehire');
  }

  /** "Sửa ngày làm việc lại" (QT-23.4 c): before that day. */
  @ApiEnvelope(RehireRecordedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Patch(':id/rehire')
  changeRehire(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RehireDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IRehireRecorded> {
    return this.lifecycle.rehire(user, id, dto, audit, 'changeRehire');
  }

  /** "Hủy làm việc lại" (QT-23.4 c). */
  @ApiEnvelope(EmployeeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Update)
  @Delete(':id/rehire')
  cancelRehire(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { updatedAt }: EmployeeVersionQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    return this.lifecycle.cancelRehire(user, id, updatedAt, audit);
  }

  /** The delete flow (QT-23.2): it asks first (X1). */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The record is deleted' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireEmployeeWrite(Remove)
  @Delete(':id')
  remove(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { acknowledged }: DeleteEmployeeQueryDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.lifecycle.remove(user, id, acknowledged, audit);
  }
}
