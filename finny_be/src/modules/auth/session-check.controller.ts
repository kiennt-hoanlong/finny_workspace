import { Controller, Get, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AllowTemporaryPassword } from '../../common/decorators/allow-temporary-password.decorator';
import { ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { SESSION_CHECK_THROTTLE } from './session-check-throttle';

@ApiTags('auth')
@ApiBearerAuth()
@Controller('auth')
export class SessionCheckController {
  /**
   * FIN-01 UC 4.1 6a: whether the session still stands, asked on every navigation. The guards give
   * the whole answer: the JWT guard reads the session, which counts as activity like any request
   * (QT-07 a). Not open to someone who resigned, whom `ResignedGuard` then limits to their profile;
   * no cell is asked for, so that refusal logs nothing.
   */
  @AllowTemporaryPassword()
  @Throttle(SESSION_CHECK_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The session is live' })
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN, HttpStatus.TOO_MANY_REQUESTS)
  @Get('session')
  check(): void {}
}
