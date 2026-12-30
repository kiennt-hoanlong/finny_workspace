import { EAuditModule, EPermissionAction, IMisaClosingResult, IMisaOpenEntry } from '@finny/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequestPath } from '../../common/decorators/request-path.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import {
  MisaClosingResultResponseDto,
  MisaOpenEntryResponseDto,
} from './dto/misa-closing-response.dto';
import { CloseMisaPeriodDto } from './dto/misa-closing.dto';
import { MisaPeriodQueryDto } from './dto/misa-export.dto';
import { MisaClosingService } from './misa-closing.service';

const { Fin02 } = EAuditModule;

/**
 * FIN-13 UC 4.19: "Chốt version MISA", by whoever exports to MISA. As for the export, the guard
 * checks the cell of FIN-02 and the service what is asked for beyond it (M-13).
 */
@ApiTags('misa-version')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('misa-closings')
export class MisaClosingsController {
  constructor(private readonly closings: MisaClosingService) {}

  /** The entries of a period that are not closed. */
  @ApiEnvelope(MisaOpenEntryResponseDto, { isArray: true })
  @RequireAccountingPermission(Fin02, EPermissionAction.Export)
  @Get('open-entries')
  listOpen(
    @CurrentUser() user: IAuthUser,
    @Query() { periodId }: MisaPeriodQueryDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IMisaOpenEntry[]> {
    return this.closings.listOpen({ user, audit, path }, periodId);
  }

  /** Closes the entries of a period but those left open. */
  @ApiEnvelope(MisaClosingResultResponseDto)
  @HttpCode(HttpStatus.OK)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT, HttpStatus.UNPROCESSABLE_ENTITY)
  @RequireAccountingPermission(Fin02, EPermissionAction.Export)
  @Post()
  close(
    @CurrentUser() user: IAuthUser,
    @Body() dto: CloseMisaPeriodDto,
    @AuditContext() audit: IAuditContext,
    @RequestPath() path: string,
  ): Promise<IMisaClosingResult> {
    return this.closings.close({ user, audit, path }, dto);
  }
}
