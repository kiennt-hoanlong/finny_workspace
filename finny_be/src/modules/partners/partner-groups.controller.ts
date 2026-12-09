import {
  Body,
  Controller,
  Get,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerGroupDto } from './dto/create-partner-group.dto';
import { PartnerGroupQueryDto } from './dto/partner-group-query.dto';
import { PartnerGroupResponseDto } from './dto/partner-group-response.dto';
import { UpdatePartnerGroupDto } from './dto/update-partner-group.dto';
import { IPartnerGroupView } from './partner-group.view';
import { PartnerGroupsService } from './partner-groups.service';

/** Any signed-in user, until the FIN-01 permissions arrive (P0-T18). */
@ApiTags('partner-groups')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('partner-groups')
export class PartnerGroupsController {
  constructor(private readonly partnerGroupsService: PartnerGroupsService) {}

  @ApiEnvelope(PartnerGroupResponseDto, { paginated: true })
  @Get()
  findAll(@Query() query: PartnerGroupQueryDto): Promise<PaginatedResult<IPartnerGroupView>> {
    return this.partnerGroupsService.findAll(query);
  }

  @ApiEnvelope(PartnerGroupResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @Post()
  create(@Body() dto: CreatePartnerGroupDto): Promise<IPartnerGroupView> {
    return this.partnerGroupsService.create(dto);
  }

  @ApiEnvelope(PartnerGroupResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePartnerGroupDto,
  ): Promise<IPartnerGroupView> {
    return this.partnerGroupsService.update(id, dto);
  }
}
