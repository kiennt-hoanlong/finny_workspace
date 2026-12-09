import { EAuditModule, EPermissionAction } from '@finny/shared';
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
import { RequirePermission } from '../../common/decorators/require-permission.decorator';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UserResponseDto } from './dto/user-response.dto';
import { IUserView } from './user.view';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@ApiErrors(
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.FORBIDDEN,
  HttpStatus.TOO_MANY_REQUESTS,
)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @ApiEnvelope(UserResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.Create)
  @Post()
  create(@Body() dto: CreateUserDto): Promise<IUserView> {
    return this.usersService.create(dto);
  }

  @ApiEnvelope(UserResponseDto, { paginated: true })
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
  @Get()
  findAll(@Query() query: PaginationQueryDto): Promise<PaginatedResult<IUserView>> {
    return this.usersService.findAll(query);
  }

  @ApiEnvelope(UserResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND)
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<IUserView> {
    return this.usersService.findOne(id);
  }

  @ApiEnvelope(UserResponseDto)
  @ApiErrors(HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @RequirePermission(EAuditModule.Fin01, EPermissionAction.Update)
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto): Promise<IUserView> {
    return this.usersService.update(id, dto);
  }
}
