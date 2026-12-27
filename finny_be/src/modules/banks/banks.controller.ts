import { IBank } from '@finny/shared';
import { Controller, Get, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AllowResigned } from '../../common/decorators/allow-resigned.decorator';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { BanksService } from './banks.service';
import { BankResponseDto } from './dto/bank-response.dto';

/** Any signed-in user: one catalogue for every company. */
@ApiTags('banks')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('banks')
export class BanksController {
  constructor(private readonly banksService: BanksService) {}

  /** In the order of the bank names. */
  @ApiEnvelope(BankResponseDto, { isArray: true })
  @AllowResigned()
  @Get()
  findAll(): Promise<IBank[]> {
    return this.banksService.findAll();
  }
}
