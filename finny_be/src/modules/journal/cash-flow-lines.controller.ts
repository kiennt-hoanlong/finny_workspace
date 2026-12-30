import {
  EAuditModule,
  EPermissionAction,
  IBulkAssignCashFlowResult,
  ICashFlowLineDetail,
  ICashFlowLineView,
} from '@finny/shared';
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
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CashFlowLinePage, CashFlowLineReadService } from './cash-flow-line-read.service';
import { CashFlowLineWriteService } from './cash-flow-line-write.service';
import {
  BulkAssignCashFlowDto,
  SplitCashFlowLineDto,
  UpdateCashFlowLineDto,
} from './dto/cash-flow-line-input.dto';
import { CashFlowLineListQueryDto } from './dto/cash-flow-line-query.dto';
import {
  BulkAssignCashFlowResultResponseDto,
  CashFlowLineDetailResponseDto,
  CashFlowLineViewResponseDto,
} from './dto/cash-flow-line-response.dto';

const { Fin13 } = EAuditModule;
const ID_PARAM = new ParseUUIDPipe();

/**
 * FIN-13 G6: the cash lines of the entries in the books, and their indicators changed by an
 * accountant (UC 4.14, QT-78, QT-79). Changing one is posting work, so it needs the cell "Ghi sổ"
 * (api-catalogue section 4, G6).
 */
@ApiTags('cash-flow-lines')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('cash-flow-lines')
export class CashFlowLinesController {
  constructor(
    private readonly reads: CashFlowLineReadService,
    private readonly writes: CashFlowLineWriteService,
  ) {}

  /**
   * 6.1: one period or more, 50 rows a page. `meta.unclassified` and `meta.unclassifiedByPeriod`
   * (what the periods still have to classify) are not in the Swagger schema of the page: the
   * envelope documents the plain meta.
   */
  @ApiEnvelope(CashFlowLineViewResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get()
  list(
    @CurrentUser() user: IAuthUser,
    @Query() query: CashFlowLineListQueryDto,
  ): Promise<CashFlowLinePage> {
    return this.reads.list(user, query);
  }

  /** 6.5: one line, why it has its indicator, and every part of its group. */
  @ApiEnvelope(CashFlowLineDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, EPermissionAction.View)
  @Get(':id')
  read(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
  ): Promise<ICashFlowLineDetail> {
    return this.reads.readDetail(user, id);
  }

  /** 6.4: one choice for many lines; those that cannot change are told in `skipped`. */
  @ApiEnvelope(BulkAssignCashFlowResultResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Post('bulk-assign')
  bulkAssign(
    @CurrentUser() user: IAuthUser,
    @Body() dto: BulkAssignCashFlowDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IBulkAssignCashFlowResult> {
    return this.writes.bulkAssign(user, dto, audit);
  }

  /** 6.2: an indicator, or "Không tính", for one line. */
  @ApiEnvelope(CashFlowLineViewResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Patch(':id')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: UpdateCashFlowLineDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICashFlowLineView> {
    return this.writes.update(user, id, dto, audit);
  }

  /** 6.3: the parts replace the whole group of the line; one part undoes the split. */
  @ApiEnvelope(CashFlowLineViewResponseDto, { isArray: true })
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin13, EPermissionAction.Post)
  @Post(':id/split')
  split(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: SplitCashFlowLineDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICashFlowLineView[]> {
    return this.writes.split(user, id, dto, audit);
  }
}
