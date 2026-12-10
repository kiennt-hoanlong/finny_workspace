import { IPartnerDuplicateSuggestion } from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AddPartnerAliasDto } from './dto/add-partner-alias.dto';
import { CreatePartnerDto } from './dto/create-partner.dto';
import { FindPartnerDuplicatesDto } from './dto/find-partner-duplicates.dto';
import { PartnerDuplicateSuggestionResponseDto } from './dto/partner-import-response.dto';
import { PartnerQueryDto } from './dto/partner-query.dto';
import { PartnerResponseDto } from './dto/partner-response.dto';
import { UpdatePartnerDto } from './dto/update-partner.dto';
import { PartnerDuplicateHintsService } from './partner-duplicate-hints.service';
import { IPartnerView } from './partner.view';
import { PartnersService } from './partners.service';

/** Any signed-in user, until the FIN-01 permissions arrive (P0-T18). */
@ApiTags('partners')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('partners')
export class PartnersController {
  constructor(
    private readonly partnersService: PartnersService,
    private readonly duplicateHints: PartnerDuplicateHintsService,
  ) {}

  @ApiEnvelope(PartnerResponseDto, { paginated: true })
  @Get()
  findAll(@Query() query: PartnerQueryDto): Promise<PaginatedResult<IPartnerView>> {
    return this.partnersService.findAll(query);
  }

  @ApiEnvelope(PartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerView> {
    return this.partnersService.findOne(id);
  }

  @ApiEnvelope(PartnerResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @Post()
  create(@Body() dto: CreatePartnerDto, @CurrentUser() actor: IAuthUser): Promise<IPartnerView> {
    return this.partnersService.create(dto, actor);
  }

  /**
   * "Có phải là …?" (QT-21): asked by the "Thêm đối tác" form before it saves. A read, sent as a
   * body so that ID numbers stay out of addresses and their logs.
   */
  @ApiEnvelope(PartnerDuplicateSuggestionResponseDto, { isArray: true })
  @HttpCode(HttpStatus.OK)
  @Post('duplicate-suggestions')
  findDuplicates(@Body() dto: FindPartnerDuplicatesDto): Promise<IPartnerDuplicateSuggestion[]> {
    return this.duplicateHints.find(dto);
  }

  @ApiEnvelope(PartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartnerDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<IPartnerView> {
    return this.partnersService.update(id, dto, actor.id);
  }

  /** Answers with the partner, whether the name was new to it or not. */
  @ApiEnvelope(PartnerResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/aliases')
  addAlias(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddPartnerAliasDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<IPartnerView> {
    return this.partnersService.addAlias(id, dto, actor.id);
  }
}
