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
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerBankAccountDto } from './dto/create-partner-bank-account.dto';
import { PartnerBankAccountResponseDto } from './dto/partner-bank-account-response.dto';
import { UpdatePartnerBankAccountDto } from './dto/update-partner-bank-account.dto';
import { IPartnerBankAccountView } from './partner-bank-account.view';
import { PartnerBankAccountsService } from './partner-bank-accounts.service';

/** Any signed-in user, until the FIN-01 permissions arrive (P0-T18). */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('partners/:id/bank-accounts')
export class PartnerBankAccountsController {
  constructor(private readonly bankAccountsService: PartnerBankAccountsService) {}

  /** The default account first, then the others in the order they were added. */
  @ApiEnvelope(PartnerBankAccountResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get()
  findAll(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerBankAccountView[]> {
    return this.bankAccountsService.findAll(id);
  }

  @ApiEnvelope(PartnerBankAccountResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Post()
  create(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePartnerBankAccountDto,
  ): Promise<IPartnerBankAccountView> {
    return this.bankAccountsService.create(id, dto);
  }

  @ApiEnvelope(PartnerBankAccountResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Patch(':accountId')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
    @Body() dto: UpdatePartnerBankAccountDto,
  ): Promise<IPartnerBankAccountView> {
    return this.bankAccountsService.update(id, accountId, dto);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The account is gone; a default account leaves no default' })
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Delete(':accountId')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('accountId', ParseUUIDPipe) accountId: string,
  ): Promise<void> {
    return this.bankAccountsService.remove(id, accountId);
  }
}
