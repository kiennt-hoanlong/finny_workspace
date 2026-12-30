import { EAuditModule, EPermissionAction } from '@finny/shared';
import { UseGuards } from '@nestjs/common';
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
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ExpectedVersionDto } from '../../common/dto/expected-version.dto';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerGroupDto } from './dto/create-partner-group.dto';
import { PartnerGroupQueryDto } from './dto/partner-group-query.dto';
import { PartnerGroupResponseDto } from './dto/partner-group-response.dto';
import { UpdatePartnerGroupDto } from './dto/update-partner-group.dto';
import { PartnerAccessGuard } from './partner-access.service';
import { IPartnerGroupView } from './partner-group.view';
import { PartnerGroupsService } from './partner-groups.service';

/** Groups are added, edited and deleted with the Update cell of FIN-03 (QT-19 d, QT-35 b). */
@ApiTags('partner-groups')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partner-groups')
export class PartnerGroupsController {
  constructor(private readonly partnerGroupsService: PartnerGroupsService) {}

  @ApiEnvelope(PartnerGroupResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get()
  findAll(@Query() query: PartnerGroupQueryDto): Promise<PaginatedResult<IPartnerGroupView>> {
    return this.partnerGroupsService.findAll(query);
  }

  @ApiEnvelope(PartnerGroupResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Post()
  create(
    @Body() dto: CreatePartnerGroupDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerGroupView> {
    return this.partnerGroupsService.create(dto, context);
  }

  @ApiEnvelope(PartnerGroupResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartnerGroupDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerGroupView> {
    return this.partnerGroupsService.update(id, dto, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.partnerGroupsService.remove(id, expectedUpdatedAt, context);
  }
}
