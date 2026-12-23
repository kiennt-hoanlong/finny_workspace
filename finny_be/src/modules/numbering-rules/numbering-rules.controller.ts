import {
  EAuditModule,
  ENumberingRowFilter,
  EPermissionAction,
  INumberingRow,
  INumberingScreen,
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
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  NumberingRowResponseDto,
  NumberingScreenResponseDto,
} from './dto/numbering-rule-response.dto';
import {
  ChangeFromDateQueryDto,
  NumberingRuleInputDto,
  NumberingScreenQueryDto,
} from './dto/numbering-rule.dto';
import { NumberingReadsService } from './numbering-reads.service';
import { NumberingRuleWritesService } from './numbering-rule-writes.service';

const { Fin02 } = EAuditModule;
const { View, Update, Delete: Remove } = EPermissionAction;

/**
 * "Danh mục › Đánh số chứng từ" (FIN-02 UC 4.17), always of the working company: no company is
 * taken from the request, and a rule of another company is not found.
 */
@ApiTags('numbering-rules')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('numbering-rules')
export class NumberingRulesController {
  constructor(
    private readonly reads: NumberingReadsService,
    private readonly writes: NumberingRuleWritesService,
  ) {}

  @ApiEnvelope(NumberingScreenResponseDto)
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findScreen(
    @Query() query: NumberingScreenQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<INumberingScreen> {
    return this.reads.findScreen(user, query.filter ?? ENumberingRowFilter.All);
  }

  /** Thiết lập (bước 2 to 6, Thiết lập số bút toán). */
  @ApiEnvelope(NumberingRowResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Put('setup')
  setup(
    @Body() dto: NumberingRuleInputDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<INumberingRow> {
    return this.writes.setup(user, dto, context);
  }

  /**
   * Đổi từ ngày, on a rule that gave a number. `checkOnly=true` runs its checks and answers the row
   * as it is, before the question of bước 3.
   */
  @ApiEnvelope(NumberingRowResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Update)
  @Post('change-from-date')
  changeFromDate(
    @Body() dto: NumberingRuleInputDto,
    @Query() query: ChangeFromDateQueryDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<INumberingRow> {
    return this.writes.changeFromDate(user, dto, context, {
      isCheckOnly: query.checkOnly === true,
    });
  }

  /** Xóa, on a rule that gave no number: answers the row as it is left. */
  @ApiEnvelope(NumberingRowResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<INumberingRow> {
    return this.writes.remove(user, id, context);
  }
}
