import { EAuditModule, EPermissionAction } from '@finny/shared';
import { ICodedRef } from '@finny/shared';
import { UseGuards } from '@nestjs/common';
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CodedRefResponseDto } from '../../common/swagger/coded-ref-response.dto';
import { PartnerAccessGuard } from './partner-access.service';
import { PartnersService } from './partners.service';

/** The choices of "Pháp nhân tương ứng" on the partner form (table 4.2, field 10). */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@UseGuards(PartnerAccessGuard)
@Controller('internal-companies')
export class InternalCompaniesController {
  constructor(private readonly partnersService: PartnersService) {}

  /** The active companies of the group, in the order of their codes (QT-06). */
  @ApiEnvelope(CodedRefResponseDto, { isArray: true })
  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Get()
  findAll(): Promise<ICodedRef[]> {
    return this.partnersService.findInternalCompanies();
  }
}
