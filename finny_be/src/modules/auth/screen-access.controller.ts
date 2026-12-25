import { Body, Controller, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { AllowResigned } from '../../common/decorators/allow-resigned.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { ScreenCheckDto } from './dto/screen-check.dto';
import { ScreenCheckThrottlerGuard } from './guards/screen-check-throttler.guard';
import { ScreenAccessService } from './screen-access.service';

@ApiTags('access')
@ApiBearerAuth()
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.UNAUTHORIZED, HttpStatus.TOO_MANY_REQUESTS)
@Controller('access')
export class ScreenAccessController {
  constructor(private readonly screenAccess: ScreenAccessService) {}

  /**
   * FIN-01 NFR 11: the page the user opened needs this cell. `204` when they hold it; else
   * `403 PERMISSION_DENIED`, and a rejected line in the access log. Open to someone who resigned
   * for that line alone: they are refused whatever the cell, and told nothing.
   */
  @AllowResigned()
  @UseGuards(ScreenCheckThrottlerGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The user may open the page' })
  @ApiErrors(HttpStatus.FORBIDDEN)
  @Post('screen-checks')
  check(
    @Body() dto: ScreenCheckDto,
    @CurrentUser() user: IAuthUser,
    @AuditContext() context: IAuditContext,
  ): Promise<void> {
    return this.screenAccess.check(user, dto, context);
  }
}
