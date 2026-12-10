import { ICodedRef } from '@finny/shared';
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CodedRefResponseDto } from './dto/coded-ref-response.dto';
import { PartnersService } from './partners.service';

/** The choices of "Pháp nhân tương ứng" on the partner form (table 4.2, field 10). */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('internal-companies')
export class InternalCompaniesController {
  constructor(private readonly partnersService: PartnersService) {}

  /** The active companies of the group, in the order of their codes (QT-06). */
  @ApiEnvelope(CodedRefResponseDto, { isArray: true })
  @Get()
  findAll(): Promise<ICodedRef[]> {
    return this.partnersService.findInternalCompanies();
  }
}
