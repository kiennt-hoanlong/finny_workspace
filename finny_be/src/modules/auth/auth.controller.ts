import { ITokenPair } from '@finny/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AllowTemporaryPassword } from '../../common/decorators/allow-temporary-password.decorator';
import { AuditContext } from '../../common/decorators/audit-context.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { AUTH_THROTTLE } from './auth-throttle';
import { AuthService, ILoginView, TSessionUserView } from './auth.service';
import {
  LoginResultResponseDto,
  SessionUserResponseDto,
  TokenPairResponseDto,
} from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';

@ApiTags('auth')
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LoginResultResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
  @Post('login')
  login(@Body() dto: LoginDto, @AuditContext() audit: IAuditContext): Promise<ILoginView> {
    return this.authService.login(dto, audit);
  }

  @Public()
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(TokenPairResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED)
  @Post('refresh')
  refresh(@Body() dto: RefreshTokenDto): Promise<ITokenPair> {
    return this.authService.refresh(dto.refreshToken);
  }

  @ApiBearerAuth()
  @AllowTemporaryPassword()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The session has ended: its tokens are refused' })
  @ApiErrors(HttpStatus.UNAUTHORIZED)
  @Post('logout')
  logout(@CurrentUser() user: IAuthUser): Promise<void> {
    return this.authService.logout(user);
  }

  @ApiBearerAuth()
  @AllowTemporaryPassword()
  @ApiEnvelope(SessionUserResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.NOT_FOUND)
  @Get('me')
  me(@CurrentUser() user: IAuthUser): Promise<TSessionUserView> {
    return this.authService.me(user);
  }
}
