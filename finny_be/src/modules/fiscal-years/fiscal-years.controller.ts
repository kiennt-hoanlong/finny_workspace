import {
  EAuditModule,
  EFiscalYearFileKind,
  EPermissionAction,
  IFiscalYearDefaults,
  IFiscalYearFile,
} from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreateFiscalYearDto } from './dto/create-fiscal-year.dto';
import { FiscalYearQueryDto, RemoveFiscalYearQueryDto } from './dto/fiscal-year-query.dto';
import {
  AccountingPeriodResponseDto,
  FiscalYearDefaultsResponseDto,
  FiscalYearFileResponseDto,
  FiscalYearResponseDto,
} from './dto/fiscal-year-response.dto';
import { UpdateFiscalYearDto } from './dto/update-fiscal-year.dto';
import { UploadFiscalYearFileDto } from './dto/upload-fiscal-year-file.dto';
import { FiscalYearFilesService } from './fiscal-year-files.service';
import { FiscalYearReadsService, workingCompanyOf } from './fiscal-year-reads.service';
import { FiscalYearWritesService } from './fiscal-year-writes.service';
import { IAccountingPeriodViewRow, IFiscalYearViewRow } from './fiscal-year.view';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/** The two files of a year, as the path of their download names them. */
const EFileSegment = {
  'tax-notice': EFiscalYearFileKind.TaxNotice,
  statements: EFiscalYearFileKind.Statements,
} as const;

type TFileSegment = keyof typeof EFileSegment;

/**
 * "Năm và kỳ" (FIN-02 UC 4.3). Each route names its FIN-02 cell at the working company and
 * refuses whoever holds the administrator role. A year of another company is not found.
 */
@ApiTags('fiscal-years')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('fiscal-years')
export class FiscalYearsController {
  constructor(
    private readonly reads: FiscalYearReadsService,
    private readonly writes: FiscalYearWritesService,
    private readonly files: FiscalYearFilesService,
  ) {}

  /** Bước 1: the newest year first. */
  @ApiEnvelope(FiscalYearResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(
    @Query() query: FiscalYearQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IFiscalYearViewRow[]> {
    return this.reads.findAll(user, query);
  }

  /**
   * Bước 3, 3a: what the form "Mở năm tài chính" opens with. The form that edits a year reads
   * `canChooseFirstPeriod` here too, so the View cell is enough: nothing here is hidden from it.
   */
  @ApiEnvelope(FiscalYearDefaultsResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get('defaults')
  findDefaults(@CurrentUser() user: IAuthUser): Promise<IFiscalYearDefaults> {
    return this.reads.findDefaults(user);
  }

  /**
   * A file for the form that opens a year or the one that edits it, sent as JSON. The route asks
   * for the View cell; the service asks for Create or Update, and logs a refusal.
   */
  @ApiEnvelope(FiscalYearFileResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.PAYLOAD_TOO_LARGE)
  @RequireAccountingPermission(Fin02, View)
  @Post('files')
  upload(
    @Body() dto: UploadFiscalYearFileDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IFiscalYearFile> {
    return this.files.upload(user, dto, context, path);
  }

  @ApiEnvelope(FiscalYearResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IFiscalYearViewRow> {
    return this.reads.findOne(user, id);
  }

  /** Bước 7: the periods of the year, by number. */
  @ApiEnvelope(AccountingPeriodResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/periods')
  findPeriods(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountingPeriodViewRow[]> {
    return this.reads.findPeriods(user, id);
  }

  /** Always a download: a file of any type is never opened by the browser as a page. */
  @ApiOkResponse({ description: 'The file itself' })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/files/:kind')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('kind', new ParseEnumPipe(Object.keys(EFileSegment))) kind: TFileSegment,
    @CurrentUser() user: IAuthUser,
  ): Promise<StreamableFile> {
    const { bytes, fileName, contentType } = await this.files.read(
      workingCompanyOf(user),
      id,
      EFileSegment[kind],
    );
    return new StreamableFile(bytes, {
      type: contentType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  @ApiEnvelope(FiscalYearResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: CreateFiscalYearDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IFiscalYearViewRow> {
    return this.writes.create(dto, user, context);
  }

  @ApiEnvelope(FiscalYearResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFiscalYearDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IFiscalYearViewRow> {
    return this.writes.update(id, dto, user, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { expectedUpdatedAt }: RemoveFiscalYearQueryDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.writes.remove(id, expectedUpdatedAt, user, context);
  }
}
