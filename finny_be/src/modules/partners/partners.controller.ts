import { EAuditModule, EPermissionAction } from '@finny/shared';
import {
  IPartnerCodeCheck,
  IPartnerCompanyBalance,
  IPartnerDuplicateSuggestion,
  IPartnerExportRow,
  IPartnerRevealedNumbers,
} from '@finny/shared';
import { Req } from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import {
  Delete,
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AddPartnerAliasDto } from './dto/add-partner-alias.dto';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { FindPartnerDuplicatesDto } from './dto/find-partner-duplicates.dto';
import { PartnerCodeCheckQueryDto } from './dto/partner-code-check-query.dto';
import { PartnerCodeCheckResponseDto } from './dto/partner-code-check-response.dto';
import { PartnerExportRowResponseDto } from './dto/partner-export-row-response.dto';
import { PartnerDuplicateSuggestionResponseDto } from './dto/partner-import-response.dto';
import { PartnerCompanyBalanceResponseDto } from './dto/partner-merge-suggestion-response.dto';
import { PartnerExportQueryDto, PartnerQueryDto } from './dto/partner-query.dto';
import {
  PartnerListItemResponseDto,
  PartnerResponseDto,
  PartnerWithSavedAliasResponseDto,
  SavedPartnerResponseDto,
} from './dto/partner-response.dto';
import { PartnerRevealedNumbersResponseDto } from './dto/partner-revealed-numbers-response.dto';
import { RemovePartnerAliasDto } from './dto/remove-partner-alias.dto';
import { RemovePartnerOldCodeDto } from './dto/remove-partner-old-code.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import {
  PartnerAccessGuard,
  PartnerAccessService,
  TPartnerAccessRequest,
} from './partner-access.service';
import { PartnerBalancesService } from './partner-balances.service';
import { PartnerDuplicateHintsService } from './partner-duplicate-hints.service';
import {
  IPartnerListItemView,
  IPartnerView,
  IPartnerWithSavedAliasView,
  ISavedPartnerView,
} from './partner.view';
import { PartnersService } from './partners.service';

/** QT-19: each route names the cell of FIN-03 it needs at the working company. */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@UseGuards(PartnerAccessGuard)
@Controller('partners')
export class PartnersController {
  constructor(
    private readonly partnersService: PartnersService,
    private readonly duplicateHints: PartnerDuplicateHintsService,
    private readonly access: PartnerAccessService,
    private readonly balances: PartnerBalancesService,
  ) {}

  @ApiEnvelope(PartnerListItemResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get()
  findAll(
    @Query() query: PartnerQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<PaginatedResult<IPartnerListItemView>> {
    return this.partnersService.findAll(query, user);
  }

  /**
   * Whether a code is taken, which the "Thêm đối tác" form asks before it checks the rest
   * (UC 4.2 5c). Above `:id`, which would read the path as an id.
   */
  @ApiEnvelope(PartnerCodeCheckResponseDto)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Get('code-check')
  checkCode(@Query() { code }: PartnerCodeCheckQueryDto): Promise<IPartnerCodeCheck> {
    return this.partnersService.checkCode(code);
  }

  @ApiEnvelope(PartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerView> {
    return this.partnersService.findOne(id);
  }

  /** QT-11.1: where the partner still has something open, asked before "Ngừng dùng" (UC 4.8 1a). */
  @ApiEnvelope(PartnerCompanyBalanceResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get(':id/balances')
  findBalances(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
  ): Promise<IPartnerCompanyBalance[]> {
    return this.balances.findAll(id, user);
  }

  @ApiEnvelope(SavedPartnerResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Post()
  create(
    @Body() dto: CreatePartnerDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<ISavedPartnerView> {
    return this.partnersService.create(dto, actor, context);
  }

  /**
   * "Có phải là …?" (QT-21): asked by the "Thêm đối tác" form before it saves. A read, sent as a
   * body so that ID numbers stay out of addresses and their logs.
   */
  @ApiEnvelope(PartnerDuplicateSuggestionResponseDto, { isArray: true })
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Post('duplicate-suggestions')
  findDuplicates(@Body() dto: FindPartnerDuplicatesDto): Promise<IPartnerDuplicateSuggestion[]> {
    return this.duplicateHints.find(dto);
  }

  @ApiEnvelope(SavedPartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  /**
   * The fields need the Update cell; `status`, which deactivates or reactivates, the Delete cell
   * (QT-19 d, e). A form that only edits leaves `status` out.
   */
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartnerDto,
    @CurrentUser() actor: IAuthUser,
    @Req() request: TPartnerAccessRequest,
    @AuditContext() context: IAuditContext,
  ): Promise<ISavedPartnerView> {
    const { status, ...fields } = dto;
    // These two change nothing by themselves: they need no cell of their own.
    const edited = Object.keys(fields).filter(
      (field) => field !== 'expectedUpdatedAt' && field !== 'reason',
    );
    if (status !== undefined) {
      await this.access.assert(request, actor, EPermissionAction.Delete);
    }
    if (status === undefined || edited.length > 0) {
      await this.access.assert(request, actor, EPermissionAction.Update);
    }
    return this.partnersService.update(id, dto, actor.id, context);
  }

  /**
   * "Dùng đối tác này" wherever a partner is typed: the Create cell, since keeping the name typed
   * as an alias needs no Update (QT-22 b). Answers with the partner, whether the name was new to it
   * or not, and with the name when it was. `409 PARTNER_INACTIVE` for a partner stopped since it
   * was offered: it is used again first (QT-22 g).
   */
  @ApiEnvelope(PartnerWithSavedAliasResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Create)
  @Post(':id/aliases')
  addAlias(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddPartnerAliasDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerWithSavedAliasView> {
    return this.partnersService.addAlias(id, dto, actor.id, context);
  }

  /** QT-18: answers with the partner, without the alias. */
  @ApiEnvelope(PartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Post(':id/aliases/remove')
  removeAlias(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RemovePartnerAliasDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerView> {
    return this.partnersService.removeAlias(id, dto, actor.id, context);
  }

  /**
   * UC 4.3 step 7: answers with the partner. `409 PARTNER_OLD_CODE_KEPT` for a code that is not of an
   * Excel row.
   */
  @ApiEnvelope(PartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Post(':id/old-codes/remove')
  removeOldCode(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RemovePartnerOldCodeDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerView> {
    return this.partnersService.removeOldCode(id, dto, actor.id, context);
  }

  /**
   * UC 4.8 "Xóa": the first reason that keeps the partner answers 409, in the order `PARTNER_MERGED`
   * for a merged one, `PARTNER_HAS_ENTRIES`, `PARTNER_IS_PROJECT_CUSTOMER`, then
   * `PARTNER_IN_CONFIRMED_MERGE`. Its code stays taken (QT-12 d).
   */
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The partner is gone, with its accounts and aliases' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Delete)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.partnersService.remove(id, actor.id, context);
  }

  /**
   * QT-36: "Xuất ra Excel", the partners the list shows under these filters, for the Export cell.
   * A POST: each export is a line of the audit log. The browser writes the MISA file.
   */
  @ApiEnvelope(PartnerExportRowResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.UNPROCESSABLE_ENTITY)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Export)
  @Post('export')
  exportRows(
    @Query() query: PartnerExportQueryDto,
    @CurrentUser() actor: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerExportRow[]> {
    return this.partnersService.exportRows(query, actor, context);
  }

  /** QT-34 b: "Hiện". The Update cell; an administrator never. Each reveal is logged. */
  @ApiEnvelope(PartnerRevealedNumbersResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.Update)
  @Post(':id/reveal')
  reveal(
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() context: IAuditContext,
  ): Promise<IPartnerRevealedNumbers> {
    return this.partnersService.reveal(id, context);
  }
}
