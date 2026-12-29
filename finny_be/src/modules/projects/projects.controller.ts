import {
  EAuditModule,
  EPermissionAction,
  IProject,
  IProjectDetail,
  IProjectFormOptions,
  IProjectSubItem,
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
import { ExpectedVersionDto } from '../../common/dto/expected-version.dto';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  ProjectDetailResponseDto,
  ProjectFormOptionsResponseDto,
  ProjectResponseDto,
  ProjectSubItemResponseDto,
} from './dto/project-response.dto';
import { SaveProjectSubItemDto, UpdateProjectSubItemDto } from './dto/save-project-sub-item.dto';
import { SaveProjectDto, UpdateProjectDto } from './dto/save-project.dto';
import { ProjectReadsService } from './project-reads.service';
import { ProjectStatusService } from './project-status.service';
import { ProjectSubItemsService } from './project-sub-items.service';
import { ProjectWritesService } from './project-writes.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Dự án" (FIN-02 UC 4.15) of the working company. Each route names its FIN-02 cell
 * (QT-63 a: closing, reopening, stopping and deleting need Xóa); a project of another company, or
 * a sub item of another project, is not found (QT-57).
 */
@ApiTags('projects')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('projects')
export class ProjectsController {
  constructor(
    private readonly reads: ProjectReadsService,
    private readonly writes: ProjectWritesService,
    private readonly statuses: ProjectStatusService,
    private readonly subItems: ProjectSubItemsService,
  ) {}

  @ApiEnvelope(ProjectResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(@CurrentUser() user: IAuthUser): Promise<IProject[]> {
    return this.reads.findAll(user);
  }

  /** What the forms offer: read by whoever holds Create or Update, so View is enough. */
  @ApiEnvelope(ProjectFormOptionsResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get('form-options')
  findFormOptions(@CurrentUser() user: IAuthUser): Promise<IProjectFormOptions> {
    return this.reads.findFormOptions(user);
  }

  @ApiEnvelope(ProjectDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IProjectDetail> {
    return this.reads.findOne(user, id);
  }

  @ApiEnvelope(ProjectResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: SaveProjectDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProject> {
    return this.writes.create(user, dto, context);
  }

  @ApiEnvelope(ProjectResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProject> {
    return this.writes.update(user, id, dto, context);
  }

  @ApiEnvelope(ProjectResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/close')
  close(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProject> {
    return this.statuses.close(user, id, expectedUpdatedAt, context);
  }

  @ApiEnvelope(ProjectResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reopen')
  reopen(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProject> {
    return this.statuses.reopen(user, id, expectedUpdatedAt, context);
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
    return this.statuses.remove(user, id, expectedUpdatedAt, context);
  }

  @ApiEnvelope(ProjectSubItemResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post(':id/sub-items')
  createSubItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveProjectSubItemDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProjectSubItem> {
    return this.subItems.create(user, id, dto, context);
  }

  @ApiEnvelope(ProjectSubItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id/sub-items/:subItemId')
  updateSubItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subItemId', ParseUUIDPipe) subItemId: string,
    @Body() dto: UpdateProjectSubItemDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProjectSubItem> {
    return this.subItems.update(user, id, subItemId, dto, context);
  }

  @ApiEnvelope(ProjectSubItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/sub-items/:subItemId/deactivate')
  deactivateSubItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subItemId', ParseUUIDPipe) subItemId: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProjectSubItem> {
    return this.subItems.deactivate(user, id, subItemId, expectedUpdatedAt, context);
  }

  @ApiEnvelope(ProjectSubItemResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/sub-items/:subItemId/reactivate')
  reactivateSubItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subItemId', ParseUUIDPipe) subItemId: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IProjectSubItem> {
    return this.subItems.reactivate(user, id, subItemId, expectedUpdatedAt, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id/sub-items/:subItemId')
  removeSubItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('subItemId', ParseUUIDPipe) subItemId: string,
    @Query() { expectedUpdatedAt }: ExpectedVersionDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.subItems.remove(user, id, subItemId, expectedUpdatedAt, context);
  }
}
