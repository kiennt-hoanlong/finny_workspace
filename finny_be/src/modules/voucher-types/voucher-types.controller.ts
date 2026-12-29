import {
  EAuditModule,
  EPermissionAction,
  IVoucherAttachmentRule,
  IVoucherType,
  IVoucherTypeDetail,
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
  UpdateVoucherAttachmentRuleDto,
  UpdateVoucherTypeDto,
  VoucherAttachmentRuleCreateDto,
  VoucherAttachmentRuleResponseDto,
  VoucherTypeDetailResponseDto,
  VoucherTypeInputDto,
  VoucherTypeQueryDto,
  VoucherTypeResponseDto,
} from './dto/voucher-type.dto';
import { VoucherAttachmentRulesService } from './voucher-attachment-rules.service';
import { VoucherTypeReadsService } from './voucher-type-reads.service';
import { VoucherTypeWritesService } from './voucher-type-writes.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Loại chứng từ" (FIN-02 UC 4.10). The catalogue is shared by the group; each route
 * still names its FIN-02 cell at the working company (QT-63), and a write needs that company
 * active (FIN-01 QT-16.2).
 */
@ApiTags('voucher-types')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('voucher-types')
export class VoucherTypesController {
  constructor(
    private readonly reads: VoucherTypeReadsService,
    private readonly writes: VoucherTypeWritesService,
    private readonly rules: VoucherAttachmentRulesService,
  ) {}

  @ApiEnvelope(VoucherTypeResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(@Query() query: VoucherTypeQueryDto): Promise<IVoucherType[]> {
    return this.reads.findAll(query);
  }

  @ApiEnvelope(VoucherTypeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequireAccountingPermission(Fin02, View)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IVoucherTypeDetail> {
    return this.reads.findOne(id);
  }

  @ApiEnvelope(VoucherTypeDetailResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: VoucherTypeInputDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IVoucherTypeDetail> {
    return this.writes.create(user, dto, context);
  }

  @ApiEnvelope(VoucherTypeDetailResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVoucherTypeDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IVoucherTypeDetail> {
    return this.writes.update(user, id, dto, context);
  }

  @ApiEnvelope(VoucherTypeResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IVoucherType> {
    return this.writes.deactivate(id, expectedUpdatedAt, context);
  }

  @ApiEnvelope(VoucherTypeResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/reactivate')
  reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IVoucherType> {
    return this.writes.reactivate(id, expectedUpdatedAt, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.writes.remove(id, expectedUpdatedAt, context);
  }

  @ApiEnvelope(VoucherAttachmentRuleResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post(':id/attachment-rules')
  createRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: VoucherAttachmentRuleCreateDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IVoucherAttachmentRule> {
    return this.rules.create(id, dto, context);
  }

  @ApiEnvelope(VoucherAttachmentRuleResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id/attachment-rules/:ruleId')
  updateRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Body() dto: UpdateVoucherAttachmentRuleDto,
    @AuditContext() context: IAuditContext,
  ): Promise<IVoucherAttachmentRule> {
    return this.rules.update(id, ruleId, dto, context);
  }

  /** Luồng xóa bước 3; the shared rule is never deleted (409). */
  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id/attachment-rules/:ruleId')
  removeRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
    @Query() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.rules.remove(id, ruleId, expectedUpdatedAt, context);
  }
}
