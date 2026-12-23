import {
  EAuditModule,
  EPermissionAction,
  ICashFlowLookup,
  ICashFlowMapping,
  ICashFlowMappingChoices,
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
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { CashFlowMappingReadsService } from './cash-flow-mapping-reads.service';
import { CashFlowMappingWritesService } from './cash-flow-mapping-writes.service';
import {
  CashFlowLookupResponseDto,
  CashFlowMappingChoicesResponseDto,
  CashFlowMappingResponseDto,
} from './dto/cash-flow-mapping-response.dto';
import {
  CashFlowLookupQueryDto,
  CashFlowMappingInputDto,
  CashFlowMappingQueryDto,
  RemoveCashFlowMappingQueryDto,
  UpdateCashFlowMappingInputDto,
} from './dto/cash-flow-mapping.dto';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Nối lưu chuyển tiền" (FIN-02 UC 4.19). The mapping is shared by the group; each route
 * needs its FIN-02 cell at the working company (QT-63), and a write needs that company active.
 */
@ApiTags('cash-flow-mappings')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('cash-flow-mappings')
export class CashFlowMappingsController {
  constructor(
    private readonly reads: CashFlowMappingReadsService,
    private readonly writes: CashFlowMappingWritesService,
  ) {}

  @ApiEnvelope(CashFlowMappingResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(@Query() query: CashFlowMappingQueryDto): Promise<ICashFlowMapping[]> {
    return this.reads.findAll(query);
  }

  /** What the selects of the form and of "Thử tra" offer, the accounts apart. */
  @ApiEnvelope(CashFlowMappingChoicesResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get('choices')
  findChoices(): Promise<ICashFlowMappingChoices> {
    return this.reads.findChoices();
  }

  /** Bước 3: "Thử tra". */
  @ApiEnvelope(CashFlowLookupResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get('lookup')
  lookUp(
    @Query() query: CashFlowLookupQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<ICashFlowLookup> {
    return this.reads.lookUp(workingCompanyOf(user), query);
  }

  @ApiEnvelope(CashFlowMappingResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: CashFlowMappingInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashFlowMapping> {
    return this.writes.create(dto, context);
  }

  @ApiEnvelope(CashFlowMappingResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCashFlowMappingInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashFlowMapping> {
    return this.writes.update(id, dto, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { expectedUpdatedAt }: RemoveCashFlowMappingQueryDto,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.writes.remove(id, expectedUpdatedAt, context);
  }
}
