import { EAuditModule, EPermissionAction, IExpenseItem } from '@finny/shared';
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
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  ExpenseItemResponseDto,
  SaveExpenseItemDto,
  UpdateExpenseItemDto,
} from './dto/expense-item.dto';
import { ExpenseItemReadsService } from './expense-item-reads.service';
import { ExpenseItemStatusService } from './expense-item-status.service';
import { ExpenseItemWritesService } from './expense-item-writes.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Hạng mục chi phí" (FIN-02 UC 4.8, 4.9). The catalogue is shared by the group; each
 * route needs its FIN-02 cell at the working company (QT-63 a, f).
 */
@ApiTags('expense-items')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('expense-items')
export class ExpenseItemsController {
  constructor(
    private readonly reads: ExpenseItemReadsService,
    private readonly writes: ExpenseItemWritesService,
    private readonly statuses: ExpenseItemStatusService,
  ) {}

  @ApiEnvelope(ExpenseItemResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(): Promise<IExpenseItem[]> {
    return this.reads.findAll();
  }

  @ApiEnvelope(ExpenseItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IExpenseItem> {
    return this.reads.findOne(id);
  }

  @ApiEnvelope(ExpenseItemResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: SaveExpenseItemDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IExpenseItem> {
    return this.writes.create(dto, context);
  }

  @ApiEnvelope(ExpenseItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateExpenseItemDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IExpenseItem> {
    return this.writes.update(id, dto, context);
  }

  /** QT-63 a: activating needs Sửa. */
  @ApiEnvelope(ExpenseItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Update)
  @Post(':id/activate')
  activate(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<IExpenseItem> {
    return this.statuses.activate(id, context);
  }

  @ApiEnvelope(ExpenseItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<IExpenseItem> {
    return this.statuses.deactivate(id, context);
  }

  @ApiEnvelope(ExpenseItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<IExpenseItem> {
    return this.statuses.reactivate(id, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.statuses.remove(id, context);
  }
}
