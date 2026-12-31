import {
  EAuditModule,
  EPermissionAction,
  ICompanyCreateOptions,
  ICompanyDeactivationPreview,
  ICompanyDetail,
  ICompanyEditOptions,
  ICompanyListActions,
  ICompanyListItem,
  IRecordHistoryEntry,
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
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireGroupAdministrator } from '../../common/decorators/require-group-administrator.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { IUploadedFile } from '../../storage/uploaded-files.service';
import { RecordHistoryEntryResponseDto } from '../audit-log/dto/record-history-entry-response.dto';
import { RecordHistoryQueryDto } from '../audit-log/dto/record-history-query.dto';
import { UploadRoute } from '../files/upload-route.decorator';
import { CompanyCreationService } from './company-creation.service';
import { CompanyDirectoryService } from './company-directory.service';
import { CompanyEditsService } from './company-edits.service';
import { CompanyEvidenceFilesService } from './company-evidence-files.service';
import { CompanyEvidenceUploadsService } from './company-evidence-uploads.service';
import { CompanyStatusService } from './company-status.service';
import { AddCompanyEvidenceDto } from './dto/company-evidence.dto';
import { CompanyListQueryDto } from './dto/company-list-query.dto';
import {
  CompanyCreateOptionsResponseDto,
  CompanyDeactivationPreviewResponseDto,
  CompanyDetailResponseDto,
  CompanyEditOptionsResponseDto,
  CompanyListActionsResponseDto,
  CompanyListItemResponseDto,
} from './dto/company-response.dto';
import { CreateCompanyDto } from './dto/create-company.dto';
import { UpdateCompanyDto } from './dto/update-company.dto';

const { Fin01 } = EAuditModule;
const { View, Create, Update, Delete } = EPermissionAction;
const BINARY = { type: 'string', format: 'binary' } as const;

/**
 * "Pháp nhân" (FIN-01 UC 4.6). Reading needs View of FIN-01 at the working company; every write
 * is for the administrator at the root company, whatever company they work in (QT-32). There is
 * no route that deletes a company (QT-16, N1d), nor one that removes an evidence file (QT-36c g).
 */
@ApiTags('companies')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('companies')
export class CompaniesController {
  constructor(
    private readonly directory: CompanyDirectoryService,
    private readonly creation: CompanyCreationService,
    private readonly edits: CompanyEditsService,
    private readonly statuses: CompanyStatusService,
    private readonly evidenceFiles: CompanyEvidenceFilesService,
    private readonly evidenceUploads: CompanyEvidenceUploadsService,
  ) {}

  @ApiEnvelope(CompanyListItemResponseDto, { paginated: true })
  @RequirePermission(Fin01, View)
  @Get()
  findPage(@Query() query: CompanyListQueryDto): Promise<PaginatedResult<ICompanyListItem>> {
    return this.directory.findPage(query);
  }

  @ApiEnvelope(CompanyListActionsResponseDto)
  @RequirePermission(Fin01, View)
  @Get('actions')
  findListActions(@CurrentUser() user: IAuthUser): Promise<ICompanyListActions> {
    return this.directory.findListActions(user);
  }

  @ApiEnvelope(CompanyCreateOptionsResponseDto)
  @RequirePermission(Fin01, View)
  @Get('form-options')
  findCreateOptions(): Promise<ICompanyCreateOptions> {
    return this.directory.findCreateOptions();
  }

  @ApiEnvelope(CompanyDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, View)
  @Get(':id')
  findOne(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ICompanyDetail> {
    return this.directory.findOne(user, id);
  }

  @ApiEnvelope(CompanyEditOptionsResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, View)
  @Get(':id/form-options')
  findEditOptions(@Param('id', ParseUUIDPipe) id: string): Promise<ICompanyEditOptions> {
    return this.directory.findEditOptions(id);
  }

  @ApiEnvelope(CompanyDeactivationPreviewResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, View)
  @Get(':id/deactivation-preview')
  findDeactivationPreview(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<ICompanyDeactivationPreview> {
    return this.directory.findDeactivationPreview(id);
  }

  @ApiEnvelope(RecordHistoryEntryResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, View)
  @Get(':id/history')
  findHistory(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordHistoryQueryDto,
  ): Promise<PaginatedResult<IRecordHistoryEntry>> {
    return this.directory.findHistory(user, id, query);
  }

  /** UC 4.6 step 4, QT-36c f: one evidence file, opened in the browser or downloaded. */
  @ApiOkResponse({
    description: 'The file itself (PDF or image)',
    content: {
      'application/pdf': { schema: BINARY },
      'image/*': { schema: BINARY },
      'application/octet-stream': { schema: BINARY },
    },
  })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(Fin01, View)
  @Get(':id/evidences/:evidenceId/file')
  async openEvidence(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('evidenceId', ParseUUIDPipe) evidenceId: string,
  ): Promise<StreamableFile> {
    const { bytes, fileName, contentType } = await this.evidenceFiles.open(id, evidenceId);
    return new StreamableFile(bytes, {
      type: contentType,
      disposition: `inline; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  }

  /** An evidence file for the Add or the Edit dialog, or for the company page (S1f). */
  @RequirePermission(Fin01, View)
  @UploadRoute()
  uploadEvidence(
    @CurrentUser() user: IAuthUser,
    @UploadedFile() file: IUploadedFile | undefined,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IUploadedStoredFile> {
    return this.evidenceUploads.upload(user, file, { audit, path });
  }

  /** Edit flow, step 3: the uploaded file becomes the one in use; the others are kept. */
  @ApiEnvelope(CompanyDetailResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireGroupAdministrator(Update)
  @Post(':id/evidences')
  addEvidence(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { evidenceFileId }: AddCompanyEvidenceDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICompanyDetail> {
    return this.evidenceUploads.add(user, id, evidenceFileId, audit);
  }

  @ApiEnvelope(CompanyDetailResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireGroupAdministrator(Create)
  @Post()
  create(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CreateCompanyDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICompanyDetail> {
    return this.creation.create(user, dto, audit);
  }

  @ApiEnvelope(CompanyDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireGroupAdministrator(Update)
  @Patch(':id')
  update(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCompanyDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<ICompanyDetail> {
    return this.edits.update(user, id, dto, { audit, path });
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(CompanyDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireGroupAdministrator(Delete)
  @Post(':id/deactivate')
  deactivate(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<ICompanyDetail> {
    return this.statuses.deactivate(user, id, audit);
  }

  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(CompanyDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireGroupAdministrator(Delete)
  @AllowInactiveCompany()
  @Post(':id/reactivate')
  reactivate(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<ICompanyDetail> {
    return this.statuses.reactivate(user, id, { audit, path });
  }
}
