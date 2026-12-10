import { EAuditModule, EPermissionAction } from '@finny/shared';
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
import { ConfirmPartnerMergeDto } from './dto/confirm-partner-merge.dto';
import { CreatePartnerMergeSuggestionDto } from './dto/create-partner-merge-suggestion.dto';
import { PartnerMergeSuggestionQueryDto } from './dto/partner-merge-suggestion-query.dto';
import {
  CreatePartnerMergeSuggestionResultResponseDto,
  PartnerMergeSuggestionResponseDto,
  PartnerMergeSuggestionSummaryResponseDto,
} from './dto/partner-merge-suggestion-response.dto';
import { RejectPartnerMergeSuggestionDto } from './dto/reject-partner-merge-suggestion.dto';
import { PartnerAccessGuard } from './partner-access.service';
import {
  ICreatePartnerMergeSuggestionResultView,
  IPartnerMergeSuggestionSummaryView,
  IPartnerMergeSuggestionView,
} from './partner-merge-suggestion.view';
import { PartnerMergeSuggestionsService } from './partner-merge-suggestions.service';

/**
 * UC 4.9. Suggesting needs the Create cell of FIN-03 (QT-19 c). Confirming and rejecting need the
 * View cell and the accountant or chief accountant role at the working
 * company (QT-19 f).
 */
@ApiTags('partner-merge-suggestions')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partner-merge-suggestions')
export class PartnerMergeSuggestionsController {
  constructor(private readonly suggestions: PartnerMergeSuggestionsService) {}

  @ApiEnvelope(PartnerMergeSuggestionSummaryResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get()
  findAll(
    @Query() query: PartnerMergeSuggestionQueryDto,
  ): Promise<PaginatedResult<IPartnerMergeSuggestionSummaryView>> {
    return this.suggestions.findAll(query);
  }

  @ApiEnvelope(PartnerMergeSuggestionResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() viewer: IAuthUser,
  ): Promise<IPartnerMergeSuggestionView> {
    return this.suggestions.findOne(id, viewer);
  }

  /** 201 also when the pair already had a suggestion waiting: `isExisting` then says so. */
  @ApiEnvelope(CreatePartnerMergeSuggestionResultResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Post()
  create(
    @Body() dto: CreatePartnerMergeSuggestionDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<ICreatePartnerMergeSuggestionResultView> {
    return this.suggestions.create(dto, actor);
  }

  /** Answers with the suggestion, now MERGED. */
  @ApiEnvelope(PartnerMergeSuggestionResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Post(':id/confirm')
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConfirmPartnerMergeDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerMergeSuggestionView> {
    return this.suggestions.confirm(id, dto, actor, context);
  }

  /** Answers with the suggestion, now REJECTED. */
  @ApiEnvelope(PartnerMergeSuggestionResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Post(':id/reject')
  reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectPartnerMergeSuggestionDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerMergeSuggestionView> {
    return this.suggestions.reject(id, dto, actor, context);
  }
}
