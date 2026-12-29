import { EAuditModule, EPermissionAction, ICurrency } from '@finny/shared';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { ExpectedVersionDto } from '../../common/dto/expected-version.dto';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CurrenciesService } from './currencies.service';
import { CurrencyCodePipe } from './currency-code.pipe';
import {
  CreateCurrencyDto,
  CurrencyResponseDto,
  UpdateCurrencyRequestDto,
} from './dto/currency.dto';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Loại tiền" (FIN-02 UC 4.13). Currencies are shared by the group; each route still
 * needs its FIN-02 cell at the working company, and the administrator role is refused.
 */
@ApiTags('currencies')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('currencies')
export class CurrenciesController {
  constructor(private readonly currencies: CurrenciesService) {}

  @ApiEnvelope(CurrencyResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(): Promise<ICurrency[]> {
    return this.currencies.findAll();
  }

  @ApiEnvelope(CurrencyResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  create(
    @Body() dto: CreateCurrencyDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ICurrency> {
    return this.currencies.create(dto, context);
  }

  @ApiEnvelope(CurrencyResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':code')
  update(
    @Param('code', CurrencyCodePipe) code: string,
    @Body() dto: UpdateCurrencyRequestDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ICurrency> {
    return this.currencies.update(code, dto, context);
  }

  @ApiEnvelope(CurrencyResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':code/deactivate')
  deactivate(
    @Param('code', CurrencyCodePipe) code: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ICurrency> {
    return this.currencies.deactivate(code, expectedUpdatedAt, context);
  }

  @ApiEnvelope(CurrencyResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':code/reactivate')
  reactivate(
    @Param('code', CurrencyCodePipe) code: string,
    @Body() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<ICurrency> {
    return this.currencies.reactivate(code, expectedUpdatedAt, context);
  }

  @ApiNoContentResponse()
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':code')
  remove(
    @Param('code', CurrencyCodePipe) code: string,
    @Query() { expectedUpdatedAt }: ExpectedVersionDto,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.currencies.remove(code, expectedUpdatedAt, context);
  }
}
