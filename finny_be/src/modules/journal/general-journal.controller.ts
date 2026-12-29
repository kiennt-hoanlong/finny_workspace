import { EAuditModule, EPermissionAction, IGeneralJournalPrint } from '@finny/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowInactiveCompany } from '../../common/decorators/allow-inactive-company.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireAccountingPermission } from '../../common/decorators/require-accounting-permission.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { BookPrintService } from './book-print.service';
import { GeneralJournalPrintDto, GeneralJournalPrintResponseDto } from './dto/book-print.dto';
import {
  GeneralJournalLineResponseDto,
  GeneralJournalMetaDto,
} from './dto/journal-entry-reads-response.dto';
import { GeneralJournalQueryDto } from './dto/journal-entry-reads.dto';
import { GeneralJournalPage, GeneralJournalService } from './general-journal.service';

/** FIN-13 UC 4.7: "Sổ Nhật ký chung". */
@ApiTags('general-journal')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('general-journal')
export class GeneralJournalController {
  constructor(
    private readonly journal: GeneralJournalService,
    private readonly prints: BookPrintService,
  ) {}

  /** 4.1: the lines of the entries in the books, in the order of QT-38, with their totals. */
  @ApiEnvelope(GeneralJournalLineResponseDto, { paginated: true, meta: GeneralJournalMetaDto })
  @RequireAccountingPermission(EAuditModule.Fin13, EPermissionAction.View)
  @Get()
  read(
    @CurrentUser() user: IAuthUser,
    @Query() query: GeneralJournalQueryDto,
  ): Promise<GeneralJournalPage> {
    return this.journal.read(user, query);
  }

  /** Bước 7: "In", every line the filters keep. Each print is a line of the audit log. */
  @ApiEnvelope(GeneralJournalPrintResponseDto)
  @ApiErrors(HttpStatus.UNPROCESSABLE_ENTITY)
  @HttpCode(HttpStatus.OK)
  @RequireAccountingPermission(EAuditModule.Fin13, EPermissionAction.View)
  @AllowInactiveCompany()
  @Post('prints')
  print(
    @CurrentUser() user: IAuthUser,
    @Body() dto: GeneralJournalPrintDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IGeneralJournalPrint> {
    return this.prints.printJournal(user, dto, audit);
  }
}
