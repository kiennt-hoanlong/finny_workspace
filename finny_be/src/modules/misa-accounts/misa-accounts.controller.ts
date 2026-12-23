import { EAuditModule, EPermissionAction, IMisaAccount, IMisaAccountExport } from '@finny/shared';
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
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { MisaAccountQueryDto } from './dto/misa-account-query.dto';
import {
  MisaAccountExportResponseDto,
  MisaAccountResponseDto,
} from './dto/misa-account-response.dto';
import { UpdateMisaAccountDto } from './dto/update-misa-account.dto';
import { MisaAccountReadsService } from './misa-account-reads.service';
import { MisaAccountWritesService } from './misa-account-writes.service';

const { Fin02 } = EAuditModule;
const { View, Create, Update, Delete: Remove, Export } = EPermissionAction;

/**
 * "Danh mục › Bảng tra tài khoản MISA cũ" (FIN-02 UC 4.6), shared by the group. Each route names
 * its FIN-02 cell at the working company and refuses the administrator role.
 */
@ApiTags('misa-accounts')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('misa-accounts')
export class MisaAccountsController {
  constructor(
    private readonly reads: MisaAccountReadsService,
    private readonly writes: MisaAccountWritesService,
  ) {}

  @ApiEnvelope(MisaAccountResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, View)
  @Get()
  findAll(): Promise<IMisaAccount[]> {
    return this.reads.findAll();
  }

  /** Bước 5: the rows of the file, which the browser writes. Logs nothing (see `done`). */
  @ApiEnvelope(MisaAccountExportResponseDto)
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(Fin02, Export)
  @Post('export')
  exportRows(
    @Query() query: MisaAccountQueryDto,
    @CurrentUser() user: IAuthUser,
  ): Promise<IMisaAccountExport> {
    return this.reads.exportRows(user, query);
  }

  /** The browser has written the file: one line "Xuất dữ liệu" (a failed file sends none). */
  @ApiNoContentResponse({ description: 'The export is logged' })
  @ApiErrors(HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.NO_CONTENT)
  @RequireAccountingPermission(Fin02, Export)
  @Post('export/done')
  recordExport(
    @Query() query: MisaAccountQueryDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.reads.recordExport(user, query, context);
  }

  @ApiEnvelope(MisaAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Update)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMisaAccountDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<IMisaAccount> {
    return this.writes.update(user, id, dto, context);
  }

  // QT-27 b, kiểm thêm 17: the list is seeded. These three exist to answer the sentence of QT-93 h
  // rather than a 404, each to whoever holds the cell the action would need.

  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Create)
  @Post()
  refuseCreate(): never {
    return this.writes.refuseListChange();
  }

  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Remove)
  @Post(':id/deactivate')
  refuseDeactivate(): never {
    return this.writes.refuseListChange();
  }

  @ApiErrors(HttpStatus.CONFLICT)
  @RequireAccountingPermission(Fin02, Remove)
  @Delete(':id')
  refuseRemove(): never {
    return this.writes.refuseListChange();
  }
}
