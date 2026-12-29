import {
  EAuditModule,
  EPermissionAction,
  EStoredFilePurpose,
  IOpenDiscrepancyGroup,
  IReconciliationRun,
  IReconciliationRunDetail,
  IResolvedDiscrepancies,
  IUploadedStoredFile,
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
  Query,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { FileUploadsService } from '../files/file-uploads.service';
import { UploadRoute } from '../files/upload-route.decorator';
import { BalanceDiscrepancyResolveService } from './balance-discrepancy-resolve.service';
import { BalanceRecalculationService } from './balance-recalculation.service';
import { BalanceReconciliationReadService } from './balance-reconciliation-read.service';
import {
  OpenDiscrepancyListQueryDto,
  RecalculateBalancesDto,
  ReconciliationRunDetailQueryDto,
  ReconciliationRunListQueryDto,
  ResolveDiscrepancyDto,
} from './dto/balance-reconciliation-input.dto';
import {
  OpenDiscrepancyGroupResponseDto,
  ReconciliationRunDetailResponseDto,
  ReconciliationRunResponseDto,
  ResolvedDiscrepanciesResponseDto,
} from './dto/balance-reconciliation-response.dto';

const { Fin13 } = EAuditModule;
const { View, ConfirmDifference } = EPermissionAction;
const ID_PARAM = new ParseUUIDPipe();
const BINARY = { type: 'string', format: 'binary' } as const;

/**
 * FIN-13 G7, "Đối soát số dư" (UC 4.13). Reading needs "Xem", marking a line and making the
 * balances again "Xác nhận chênh lệch" (api-catalogue section 4, G7).
 */
@ApiTags('balance-reconciliation')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('balance-reconciliation')
export class BalanceReconciliationController {
  constructor(
    private readonly reads: BalanceReconciliationReadService,
    private readonly marking: BalanceDiscrepancyResolveService,
    private readonly recalculation: BalanceRecalculationService,
    private readonly uploads: FileUploadsService,
  ) {}

  /** 7.1: the runs of the working company, newest first. */
  @ApiEnvelope(ReconciliationRunResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin13, View)
  @Get('runs')
  listRuns(
    @CurrentUser() user: IAuthUser,
    @Query() query: ReconciliationRunListQueryDto,
  ): Promise<PaginatedResult<IReconciliationRun>> {
    return this.reads.listRuns(user, query);
  }

  /** 7.2: a run with a page of its lines. The screen asks again while a recalculation runs. */
  @ApiEnvelope(ReconciliationRunDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, View)
  @Get('runs/:id')
  readRun(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Query() query: ReconciliationRunDetailQueryDto,
  ): Promise<IReconciliationRunDetail> {
    return this.reads.readRunDetail(user, id, query);
  }

  /** 7.3: "Dòng chưa xử lý", one row for each period, account and party. */
  @ApiEnvelope(OpenDiscrepancyGroupResponseDto, { paginated: true })
  @RequireAccountingPermission(Fin13, View)
  @Get('open-discrepancies')
  listOpen(
    @CurrentUser() user: IAuthUser,
    @Query() query: OpenDiscrepancyListQueryDto,
  ): Promise<PaginatedResult<IOpenDiscrepancyGroup>> {
    return this.reads.listOpenGroups(user, query);
  }

  /**
   * A file of evidence, kept until 7.4 takes it: a PDF, a photo or a workbook of Excel that can be
   * opened (UC 4.13, "Tệp đính kèm").
   */
  @RequireAccountingPermission(Fin13, ConfirmDifference)
  @UploadRoute()
  upload(
    @UploadedFile() file: IUploadedFile | undefined,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUploadedStoredFile> {
    return this.uploads.upload(
      user,
      file,
      {
        purpose: EStoredFilePurpose.ReconciliationEvidence,
        module: null,
        isDocument: true,
        takesWorkbooks: true,
      },
      { context, path },
    );
  }

  /** 7.4: "Đánh dấu đã xử lý", with a note and up to five files. */
  @ApiEnvelope(ResolvedDiscrepanciesResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(
    HttpStatus.BAD_REQUEST,
    HttpStatus.NOT_FOUND,
    HttpStatus.CONFLICT,
    HttpStatus.UNPROCESSABLE_ENTITY,
  )
  @RequireAccountingPermission(Fin13, ConfirmDifference)
  @Post('discrepancies/:id/resolve')
  resolve(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Body() dto: ResolveDiscrepancyDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IResolvedDiscrepancies> {
    return this.marking.resolve(user, id, dto, audit);
  }

  /** 7.5: "Tính lại số dư từ sổ". Answers the run at once; 7.2 tells when it has ended. */
  @ApiEnvelope(ReconciliationRunResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin13, ConfirmDifference)
  @Post('recalculate')
  recalculate(
    @CurrentUser() user: IAuthUser,
    @Body() dto: RecalculateBalancesDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IReconciliationRun> {
    return this.recalculation.start(user, dto, audit);
  }

  /** 7.7: one evidence file of a line, opened in the browser or downloaded. */
  @ApiOkResponse({
    description: 'The file itself',
    content: {
      'application/pdf': { schema: BINARY },
      'image/*': { schema: BINARY },
      'application/octet-stream': { schema: BINARY },
    },
  })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin13, View)
  @Get('discrepancies/:id/attachments/:attachmentId')
  async openAttachment(
    @CurrentUser() user: IAuthUser,
    @Param('id', ID_PARAM) id: string,
    @Param('attachmentId', ID_PARAM) attachmentId: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<StreamableFile> {
    const file = await this.reads.openAttachment(user, id, attachmentId, audit);
    return new StreamableFile(file.bytes, {
      type: file.contentType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
    });
  }
}
