import {
  EAuditModule,
  EPermissionAction,
  ICashFlowTarget,
  ISampleEntry,
  ISampleEntryNextCode,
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
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CashFlowTargetResponseDto } from '../cash-flow-mappings/dto/cash-flow-target-response.dto';
import { SampleEntryCashFlowPreviewDto } from './dto/sample-entry-cash-flow-preview.dto';
import {
  SampleEntryInputDto,
  SampleEntryNextCodeResponseDto,
  SampleEntryQueryDto,
  SampleEntryResponseDto,
  UpdateSampleEntryInputDto,
} from './dto/sample-entry.dto';
import { SampleEntryReadsService } from './sample-entry-reads.service';
import { SampleEntryStatusService } from './sample-entry-status.service';
import { SampleEntryWritesService } from './sample-entry-writes.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Nghiệp vụ mẫu" (FIN-02 UC 4.11). The catalogue is shared by the group; each route
 * needs its FIN-02 cell at the working company (QT-63), and a write needs that company active.
 */
@ApiTags('sample-entries')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('sample-entries')
export class SampleEntriesController {
  constructor(
    private readonly reads: SampleEntryReadsService,
    private readonly writes: SampleEntryWritesService,
    private readonly statuses: SampleEntryStatusService,
  ) {}

  @ApiEnvelope(SampleEntryResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(@Query() query: SampleEntryQueryDto): Promise<ISampleEntry[]> {
    return this.reads.findAll(query);
  }

  /** Bước 2: the code "Thêm nghiệp vụ mẫu" fills in. */
  @ApiEnvelope(SampleEntryNextCodeResponseDto)
  @RequireAccountingPermission(Fin02, Create)
  @Get('next-code')
  findNextCode(): Promise<ISampleEntryNextCode> {
    return this.reads.findNextCode();
  }

  /** Bảng 4.11a dòng 7 while the form is filled in; a POST for its lines, it saves nothing. */
  @ApiEnvelope(CashFlowTargetResponseDto, { isArray: true })
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, View)
  @Post('cash-flow-preview')
  previewCashFlow(@Body() dto: SampleEntryCashFlowPreviewDto): Promise<ICashFlowTarget[]> {
    return this.reads.previewCashFlow(dto);
  }

  @ApiEnvelope(SampleEntryResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<ISampleEntry> {
    return this.reads.findOne(id);
  }

  @ApiEnvelope(SampleEntryResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: SampleEntryInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ISampleEntry> {
    return this.writes.create(dto, context);
  }

  @ApiEnvelope(SampleEntryResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSampleEntryInputDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ISampleEntry> {
    return this.writes.update(id, dto, context);
  }

  @ApiEnvelope(SampleEntryResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<ISampleEntry> {
    return this.statuses.deactivate(id, context);
  }

  @ApiEnvelope(SampleEntryResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<ISampleEntry> {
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
