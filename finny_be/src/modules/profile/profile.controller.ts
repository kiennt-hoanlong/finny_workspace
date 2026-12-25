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
} from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AllowResigned } from '../../common/decorators/allow-resigned.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { MyProfileResponseDto } from './dto/my-profile-response.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { ProfileService } from './profile.service';
import { IMyProfileView } from './profile.view';

/**
 * "Hồ sơ của tôi" (FIN-01 UC 4.2). No cell of the permission matrix is asked for (QT-33): every
 * route acts on the caller's own account and nothing else.
 */
@ApiTags('profile')
@ApiBearerAuth()
@ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
@Controller('me')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @AllowResigned()
  @ApiEnvelope(MyProfileResponseDto)
  @Get('profile')
  find(@CurrentUser() user: IAuthUser): Promise<IMyProfileView> {
    return this.profile.find(user);
  }

  @ApiEnvelope(MyProfileResponseDto)
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.CONFLICT)
  @Patch('profile')
  update(
    @CurrentUser() user: IAuthUser,
    @Body() dto: UpdateMyProfileDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<IMyProfileView> {
    return this.profile.update(user, dto, audit);
  }

  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'That session has ended: its tokens are refused' })
  @ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.NOT_FOUND, HttpStatus.CONFLICT)
  @Delete('sessions/:id')
  endSession(
    @CurrentUser() user: IAuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.profile.endSession(user, id, audit);
  }
}
