import {
  EAuditModule,
  EPermissionAction,
  EStoredFilePurpose,
  ICashSource,
  ICashSourceCheck,
  ICashSourceOptions,
  ICashSourceSaved,
  IUploadedStoredFile,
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
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { ExpectedVersionDto } from '../../common/dto/expected-version.dto';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { FileUploadsService } from '../files/file-uploads.service';
import { UploadRoute } from '../files/upload-route.decorator';
import { CashSourceReadsService } from './cash-source-reads.service';
import { CashSourceWritesService } from './cash-source-writes.service';
import {
  CashSourceCheckResponseDto,
  CashSourceOptionsResponseDto,
  CashSourceQueryDto,
  CashSourceResponseDto,
  CashSourceSavedResponseDto,
  CashSourceSendDto,
  ChangeCustodianDto,
  CreateCashSourceDto,
  RevealResponseDto,
  SendCashSourceDto,
  UpdateCashSourceDto,
} from './dto/cash-source.dto';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Nguồn tiền" (FIN-02 UC 4.16) of the working company. Each route names its FIN-02
 * cell (QT-63) and refuses the administrator role; a source of another company is not found.
 */
@ApiTags('cash-sources')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('cash-sources')
export class CashSourcesController {
  constructor(
    private readonly reads: CashSourceReadsService,
    private readonly writes: CashSourceWritesService,
    private readonly uploads: FileUploadsService,
  ) {}

  /** UC 4.16 bước 2: the bank's confirmation, kept until the source is saved (Bảng 4.16 row 15). */
  @RequireAccountingPermission(Fin02, View)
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
      { purpose: EStoredFilePurpose.CashSourceConfirmation, module: Fin02, isDocument: true },
      { context, path },
    );
  }

  @ApiEnvelope(CashSourceResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(
    @Query() query: CashSourceQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<ICashSource[]> {
    return this.reads.findAll(user, query);
  }

  /**
   * What the add form and "Đổi người giữ quỹ" offer: read by whoever holds Create or Update, so
   * the View cell (every one of them holds it, QT-63) is enough. Nothing here is beyond View.
   */
  @ApiEnvelope(CashSourceOptionsResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get('options')
  findOptions(@CurrentUser() user: IAuthUser): Promise<ICashSourceOptions> {
    return this.reads.findOptions(user);
  }

  /** "Lưu" of the add form: 3a to 3k before the send dialog opens; nothing is written. */
  @ApiEnvelope(CashSourceCheckResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Create)
  @Post('check')
  check(
    @Body() dto: CreateCashSourceDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<ICashSourceCheck> {
    return this.writes.check(user, dto);
  }

  @ApiEnvelope(CashSourceSavedResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: SendCashSourceDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    return this.writes.create(user, dto, context);
  }

  @ApiEnvelope(CashSourceResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<ICashSource> {
    return this.reads.findOne(user, id);
  }

  /** "Hiện" (QT-59 k): each call is a line of the log. */
  @ApiEnvelope(RevealResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/account-number')
  reveal(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<{ accountNumber: string | null }> {
    return this.reads.reveal(user, id, context);
  }

  @ApiEnvelope(CashSourceSavedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCashSourceDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    return this.writes.update(user, id, dto, context);
  }

  @ApiEnvelope(CashSourceSavedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Update)
  @Post(':id/custodian')
  changeCustodian(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ChangeCustodianDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    return this.writes.changeCustodian(user, id, dto, context);
  }

  /** "Ngừng dùng" pressed: why the send dialog does not open (3a); nothing is written. */
  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate/check')
  checkDeactivation(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.writes.checkDeactivation(user, id, context);
  }

  @ApiEnvelope(CashSourceSavedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CashSourceSendDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    return this.writes.deactivate(user, id, dto, context);
  }

  @ApiEnvelope(CashSourceSavedResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CashSourceSendDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<ICashSourceSaved> {
    return this.writes.reactivate(user, id, dto, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { expectedUpdatedAt }: ExpectedVersionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.writes.remove(user, id, expectedUpdatedAt, context);
  }
}
