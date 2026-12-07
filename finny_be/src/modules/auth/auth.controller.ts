import { ITokenPair } from '@finny/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { ApiEnvelope, ApiErrors } from '../../common/swagger/api-envelope.decorator';
import { UserResponseDto } from '../users/dto/user-response.dto';
import { IUserView } from '../users/user.view';
import { AUTH_THROTTLE } from './auth-throttle';
import { AuthService, IAuthResult } from './auth.service';
import { AuthResultResponseDto, TokenPairResponseDto } from './dto/auth-response.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { RegisterDto } from './dto/register.dto';
import { RequestOtpDto } from './dto/request-otp.dto';

@ApiTags('auth')
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS)
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The code was emailed' })
  @ApiErrors(HttpStatus.CONFLICT, HttpStatus.BAD_GATEWAY)
  @Post('register/request-otp')
  requestOtp(@Body() dto: RequestOtpDto): Promise<void> {
    return this.authService.requestRegistrationOtp(dto.email);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @ApiEnvelope(AuthResultResponseDto, { status: HttpStatus.CREATED })
  @ApiErrors(HttpStatus.CONFLICT)
  @Post('register')
  register(@Body() dto: RegisterDto): Promise<IAuthResult> {
    return this.authService.register(dto);
  }

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(AuthResultResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED)
  @Post('login')
  login(@Body() dto: LoginDto): Promise<IAuthResult> {
    return this.authService.login(dto);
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
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The session has ended: its tokens are refused' })
  @ApiErrors(HttpStatus.UNAUTHORIZED)
  @Post('logout')
  logout(@CurrentUser() user: IAuthUser): Promise<void> {
    return this.authService.logout(user.sessionId);
  }

  @ApiBearerAuth()
  @ApiEnvelope(UserResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.NOT_FOUND)
  @Get('me')
  me(@CurrentUser() user: IAuthUser): Promise<IUserView> {
    return this.authService.me(user.id);
  }
}
