import { ILarkApp, ISessionAccess, ITokenPair, IWorkingCompany } from '@finny/shared';
import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiNoContentResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AllowResigned } from '../../common/decorators/allow-resigned.decorator';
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
  LarkAppResponseDto,
  LarkOpenResponseDto,
  LoginResultResponseDto,
  SessionAccessResponseDto,
  SessionUserResponseDto,
  TokenPairResponseDto,
  WorkingCompanyResponseDto,
} from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LarkOpenDto, LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { SwitchCompanyDto } from './dto/switch-company.dto';
import { LarkOpenService, TLarkOpenView } from './lark-open.service';
import { PasswordChangeService } from './password-change.service';
import { SESSION_CHECK_THROTTLE } from './session-check-throttle';

@ApiTags('auth')
@ApiErrors(HttpStatus.BAD_REQUEST, HttpStatus.TOO_MANY_REQUESTS)
@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly passwordChange: PasswordChangeService,
    private readonly larkOpen: LarkOpenService,
  ) {}

  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LoginResultResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
  @Post('login')
  login(@Body() dto: LoginDto, @AuditContext() audit: IAuditContext): Promise<ILoginView> {
    return this.authService.login(dto, audit);
  }

  /** FIN-04 UC-04: which app of Lark a page opened inside Lark asks about its user. No secret. */
  @Public()
  @ApiEnvelope(LarkAppResponseDto)
  @Get('lark/app')
  findLarkApp(): ILarkApp {
    return { appId: this.larkOpen.appId };
  }

  /**
   * FIN-04 UC-04: a page of Finny opened inside Lark. Answers whether the session it holds goes
   * on, a new session when Lark vouches for someone who may sign in without a password, or that
   * the login screen is to be shown. A locked account is refused with the sentence of its lock.
   */
  @Public()
  @Throttle(AUTH_THROTTLE)
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(LarkOpenResponseDto)
  @ApiErrors(HttpStatus.FORBIDDEN)
  @Post('lark/open')
  openInLark(
    @Body() { code, refreshToken }: LarkOpenDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<TLarkOpenView> {
    return this.larkOpen.open({ code, refreshToken }, audit);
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
  @AllowResigned()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The session has ended: its tokens are refused' })
  @ApiErrors(HttpStatus.UNAUTHORIZED)
  @Post('logout')
  logout(@CurrentUser() user: IAuthUser): Promise<void> {
    return this.authService.logout(user);
  }

  @ApiBearerAuth()
  @AllowTemporaryPassword()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The password is changed and every session has ended' })
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
  @Post('change-password')
  changePassword(
    @CurrentUser() user: IAuthUser,
    @Body() dto: ChangePasswordDto,
    @AuditContext() audit: IAuditContext,
  ): Promise<void> {
    return this.passwordChange.change(user, dto, audit);
  }

  @ApiBearerAuth()
  @AllowTemporaryPassword()
  @AllowResigned()
  @ApiEnvelope(SessionUserResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.NOT_FOUND)
  @Get('me')
  me(@CurrentUser() user: IAuthUser): Promise<TSessionUserView> {
    return this.authService.me(user);
  }

  /**
   * What the session may do now: a change of the matrix ends no session and applies from the next
   * action (FIN-01 QT-33 d). The pages ask on every navigation, after `GET /auth/session`, so it has
   * the same limit, counted for this route alone.
   */
  @ApiBearerAuth()
  @AllowTemporaryPassword()
  @Throttle(SESSION_CHECK_THROTTLE)
  @ApiEnvelope(SessionAccessResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.FORBIDDEN)
  @Get('access')
  access(@CurrentUser() user: IAuthUser): Promise<ISessionAccess> {
    return this.authService.findAccess(user);
  }

  @ApiBearerAuth()
  @ApiEnvelope(WorkingCompanyResponseDto, { isArray: true })
  @ApiErrors(HttpStatus.UNAUTHORIZED)
  @Get('companies')
  companies(@CurrentUser() user: IAuthUser): Promise<IWorkingCompany[]> {
    return this.authService.findSelectableCompanies(user);
  }

  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiEnvelope(SessionUserResponseDto)
  @ApiErrors(HttpStatus.UNAUTHORIZED, HttpStatus.CONFLICT)
  @Post('active-company')
  switchCompany(
    @CurrentUser() user: IAuthUser,
    @Body() dto: SwitchCompanyDto,
  ): Promise<TSessionUserView> {
    return this.authService.switchCompany(user, dto.companyId);
  }
}
