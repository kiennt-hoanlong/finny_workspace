import { EAuditModule, EPermissionAction } from '@finny/shared';
import { IPartnerImportRow, IResolvedPartnerImportRow } from '@finny/shared';
import { Req } from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerImportDto } from './dto/create-partner-import.dto';
import {
  PartnerImportPendingRowQueryDto,
  PartnerImportQueryDto,
  PartnerImportRowQueryDto,
} from './dto/partner-import-query.dto';
import {
  PartnerImportPendingRowResponseDto,
  PartnerImportResponseDto,
  PartnerImportRowResponseDto,
  ResolvedPartnerImportRowResponseDto,
} from './dto/partner-import-response.dto';
import { ResolvePartnerImportRowDto } from './dto/resolve-partner-import-row.dto';
import {
  PartnerAccessGuard,
  PartnerAccessService,
  TPartnerAccessRequest,
} from './partner-access.service';
import { IPartnerImportPendingRowView, IPartnerImportView } from './partner-import.view';
import { PartnerImportsService } from './partner-imports.service';

/**
 * UC 4.6. Importing and choosing for a waiting row need the Create cell of FIN-03 (QT-19 c). So do
 * the reads: the page "Nhập từ Excel" is for the holders of that cell alone, as the rows of a file
 * tell of people who may not be in the directory. The body of `POST /partner-imports` may be large:
 * see `PARTNER_IMPORT_MAX_BODY_BYTES`.
 */
@ApiTags('partner-imports')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partner-imports')
export class PartnerImportsController {
  constructor(private readonly imports: PartnerImportsService) {}

  /** Answers at once, the import waiting: read it again until it is COMPLETED or FAILED. */
  @ApiEnvelope(PartnerImportResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.PAYLOAD_TOO_LARGE, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Post()
  create(
    @Body() dto: CreatePartnerImportDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerImportView> {
    return this.imports.create(dto, actor.id, context);
  }

  @ApiEnvelope(PartnerImportResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get()
  findAll(@Query() query: PartnerImportQueryDto): Promise<PaginatedResult<IPartnerImportView>> {
    return this.imports.findAll(query);
  }

  @ApiEnvelope(PartnerImportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerImportView> {
    return this.imports.findOne(id);
  }

  @ApiEnvelope(PartnerImportRowResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get(':id/rows')
  findRows(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PartnerImportRowQueryDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    return this.imports.findRows(id, query, actor.id);
  }

  @ApiEnvelope(PartnerImportRowResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get(':id/assigned-codes')
  findAssignedCodes(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PartnerImportRowQueryDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    return this.imports.findAssignedCodes(id, query, actor.id);
  }

  /** QT-28 d: the rows whose partner was added without the bank account they give. */
  @ApiEnvelope(PartnerImportRowResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get(':id/account-notes')
  findAccountNotes(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PartnerImportRowQueryDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    return this.imports.findAccountNotes(id, query, actor.id);
  }

  /**
   * "Tải tệp lỗi" (step 7). A person's numbers come in full to who uploaded the file and to the
   * holders of the Update cell. Not paged: an import has at most 5000 rows.
   */
  @ApiEnvelope(PartnerImportRowResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get(':id/error-rows')
  findErrorRows(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: IAuthUser,
  ): Promise<IPartnerImportRow[]> {
    return this.imports.findErrorRows(id, actor);
  }
}

/** UC 4.6 step 6: the "Dòng chờ chọn" tab and its three buttons. */
@ApiTags('partner-imports')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partner-import-rows')
export class PartnerImportRowsController {
  constructor(
    private readonly imports: PartnerImportsService,
    private readonly access: PartnerAccessService,
  ) {}

  @ApiEnvelope(PartnerImportPendingRowResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get('pending')
  findPending(
    @Query() query: PartnerImportPendingRowQueryDto,
  ): Promise<PaginatedResult<IPartnerImportPendingRowView>> {
    return this.imports.findPendingRows(query);
  }

  /**
   * Answers with the row decided. 409 when it no longer waits, or its partner is inactive. Also
   * when "Không phải, thêm đối tác mới" finds the code of the row taken: the row still waits (6c).
   * `reactivate` also needs the Delete cell: only that cell makes a partner active again (QT-22 g).
   */
  @ApiEnvelope(ResolvedPartnerImportRowResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Post(':id/resolve')
  async resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolvePartnerImportRowDto,
    @CurrentUser() actor: IAuthUser,
    @Req() request: TPartnerAccessRequest,
    @AuditContext() context: IAuditContext,
  ): Promise<IResolvedPartnerImportRow> {
    if (dto.reactivate === true) {
      await this.access.assert(request, actor, EPermissionAction.Delete);
    }
    return this.imports.resolve(id, dto, actor, context);
  }
}
