import { IPartnerImportRow } from '@finny/shared';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreatePartnerImportDto } from './dto/create-partner-import.dto';
import {
  PartnerImportPendingRowQueryDto,
  PartnerImportQueryDto,
  PartnerImportRowQueryDto,
} from './dto/partner-import-query.dto';
import {
  PartnerImportPendingRowResponseDto,
  PartnerImportResponseDto,
  PartnerImportRowResponseDto,
} from './dto/partner-import-response.dto';
import { ResolvePartnerImportRowDto } from './dto/resolve-partner-import-row.dto';
import { IPartnerImportPendingRowView, IPartnerImportView } from './partner-import.view';
import { PartnerImportsService } from './partner-imports.service';

/**
 * UC 4.6. Any signed-in user imports, reads and chooses, until the FIN-01 permissions arrive
 * (P0-T18). The body of `POST /partner-imports` may be large: see `PARTNER_IMPORT_MAX_BODY_BYTES`.
 */
@ApiTags('partner-imports')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('partner-imports')
export class PartnerImportsController {
  constructor(private readonly imports: PartnerImportsService) {}

  /** Answers at once, the import waiting: read it again until it is COMPLETED or FAILED. */
  @ApiEnvelope(PartnerImportResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.PAYLOAD_TOO_LARGE)
  @Post()
  create(
    @Body() dto: CreatePartnerImportDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<IPartnerImportView> {
    return this.imports.create(dto, actor.id);
  }

  @ApiEnvelope(PartnerImportResponseDto, { paginated: true })
  @Get()
  findAll(@Query() query: PartnerImportQueryDto): Promise<PaginatedResult<IPartnerImportView>> {
    return this.imports.findAll(query);
  }

  @ApiEnvelope(PartnerImportResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerImportView> {
    return this.imports.findOne(id);
  }

  @ApiEnvelope(PartnerImportRowResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id/rows')
  findRows(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PartnerImportRowQueryDto,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    return this.imports.findRows(id, query);
  }

  @ApiEnvelope(PartnerImportRowResponseDto, { paginated: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id/assigned-codes')
  findAssignedCodes(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PartnerImportRowQueryDto,
  ): Promise<PaginatedResult<IPartnerImportRow>> {
    return this.imports.findAssignedCodes(id, query);
  }

  /** Not paged: an import has at most 5000 rows. */
  @ApiEnvelope(PartnerImportRowResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.NOT_FOUND)
  @Get(':id/error-rows')
  findErrorRows(@Param('id', ParseUUIDPipe) id: string): Promise<IPartnerImportRow[]> {
    return this.imports.findErrorRows(id);
  }
}

/** UC 4.6 step 6: the "Dòng chờ chọn" tab and its three buttons. */
@ApiTags('partner-imports')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('partner-import-rows')
export class PartnerImportRowsController {
  constructor(private readonly imports: PartnerImportsService) {}

  @ApiEnvelope(PartnerImportPendingRowResponseDto, { paginated: true })
  @Get('pending')
  findPending(
    @Query() query: PartnerImportPendingRowQueryDto,
  ): Promise<PaginatedResult<IPartnerImportPendingRowView>> {
    return this.imports.findPendingRows(query);
  }

  /** Answers with the row decided. 409 when it no longer waits, or its partner is inactive. */
  @ApiEnvelope(PartnerImportRowResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @HttpCode(HttpStatus.OK)
  @Post(':id/resolve')
  resolve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolvePartnerImportRowDto,
    @CurrentUser() actor: IAuthUser,
  ): Promise<IPartnerImportRow> {
    return this.imports.resolve(id, dto, actor);
  }
}
