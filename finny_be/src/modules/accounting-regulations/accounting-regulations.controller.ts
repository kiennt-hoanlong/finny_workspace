import {
  EAuditModule,
  EPermissionAction,
  EStoredFilePurpose,
  IAccountingRegulation,
  IAccountingRegulationDetail,
  IRegulationOption,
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
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { ExpectedVersionDto } from '../../common/dto/expected-version.dto';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { FileUploadsService } from '../files/file-uploads.service';
import { UploadRoute } from '../files/upload-route.decorator';
import {
  RegulationDetailResponseDto,
  RegulationInputDto,
  RegulationOptionResponseDto,
  RegulationQueryDto,
  RegulationResponseDto,
  UpdateRegulationDto,
} from './dto/regulation.dto';
import { RegulationReadsService } from './regulation-reads.service';
import { RegulationWritesService } from './regulation-writes.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Chính sách kế toán › Quy chế hạch toán" (FIN-02 UC 4.7) of the working company.
 * Each route names its FIN-02 cell (QT-63); a regulation of another company is not found.
 */
@ApiTags('accounting-regulations')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('accounting-regulations')
export class AccountingRegulationsController {
  constructor(
    private readonly reads: RegulationReadsService,
    private readonly writes: RegulationWritesService,
    private readonly uploads: FileUploadsService,
  ) {}

  /** Quy chế bước 2: the signed file, kept until the regulation is saved (Bảng 4.7a row 7). */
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
      { purpose: EStoredFilePurpose.AccountingRegulation, module: Fin02, isDocument: true },
      { context, path },
    );
  }

  @ApiEnvelope(RegulationResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(
    @Query() query: RegulationQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountingRegulation[]> {
    return this.reads.findAll(workingCompanyOf(user), query);
  }

  @ApiEnvelope(RegulationOptionResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get('options')
  findOptions(@CurrentUser() user: IAuthUser): Promise<IRegulationOption[]> {
    return this.reads.findOptions(workingCompanyOf(user));
  }

  @ApiEnvelope(RegulationDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IAccountingRegulationDetail> {
    return this.reads.findDetail(workingCompanyOf(user), id);
  }

  @ApiOkResponse({ description: 'The signed file, or one it replaced' })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id/files/:fileId')
  async download(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<StreamableFile> {
    const { bytes, fileName, contentType } = await this.reads.readFile(
      workingCompanyOf(user),
      id,
      fileId,
    );
    return new StreamableFile(bytes, {
      type: contentType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  @ApiEnvelope(RegulationResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: RegulationInputDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountingRegulation> {
    return this.writes.create(user, dto, context);
  }

  @ApiEnvelope(RegulationResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRegulationDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IAccountingRegulation> {
    return this.writes.update(user, id, dto, context);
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
