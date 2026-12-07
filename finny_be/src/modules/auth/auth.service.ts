import { randomUUID } from 'node:crypto';
import { EApiErrorCode, ITokenPair } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IAuthUser, IJwtPayload } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { UserCredentialsService } from '../users/user-credentials.service';
import { IUserView } from '../users/user.view';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginAttemptsService } from './login-attempts.service';
import { RegistrationOtpService } from './registration-otp.service';

export interface IAuthResult extends ITokenPair {
  user: IUserView;
}

const invalidRefreshToken = (): AppException =>
  new AppException(
    HttpStatus.UNAUTHORIZED,
    EApiErrorCode.InvalidRefreshToken,
    'Invalid refresh token',
  );

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash(randomUUID());

  constructor(
    private readonly usersService: UsersService,
    private readonly credentials: UserCredentialsService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<TEnv, true>,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly registrationOtp: RegistrationOtpService,
  ) {}

  requestRegistrationOtp(email: string): Promise<void> {
    return this.registrationOtp.request(email);
  }

  async register(dto: RegisterDto): Promise<IAuthResult> {
    await this.registrationOtp.verify(dto.email, dto.otp);
    const user = await this.usersService.create({
      email: dto.email,
      password: dto.password,
      name: dto.name,
    });
    return { user, ...(await this.issueTokens(user)) };
  }

  async login(dto: LoginDto): Promise<IAuthResult> {
    const lockedFor = await this.loginAttempts.getLockSeconds(dto.email);
    if (lockedFor > 0) {
      throw new TooManyLoginAttemptsException(lockedFor);
    }
    const found = await this.credentials.findByEmail(dto.email);
    // Always run one argon2 verification so unknown emails take as long as real ones.
    const passwordHash = found?.passwordHash ?? (await this.dummyHash);
    const passwordValid = await argon2.verify(passwordHash, dto.password);
    if (!found || !passwordValid) {
      const newLock = await this.loginAttempts.registerFailure(dto.email);
      if (newLock > 0) {
        throw new TooManyLoginAttemptsException(newLock);
      }
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        EApiErrorCode.InvalidCredentials,
        'Invalid credentials',
      );
    }
    await this.loginAttempts.reset(dto.email);
    const [user, tokens] = await Promise.all([
      this.usersService.findOne(found.id),
      this.issueTokens(found),
    ]);
    return { user, ...tokens };
  }

  async refresh(refreshToken: string): Promise<ITokenPair> {
    let payload: IJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<IJwtPayload>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw invalidRefreshToken();
    }

    const found = await this.credentials.findById(payload.sub);
    if (!found?.refreshTokenHash || !(await argon2.verify(found.refreshTokenHash, refreshToken))) {
      throw invalidRefreshToken();
    }
    return this.issueTokens(found);
  }

  logout(userId: string): Promise<void> {
    return this.credentials.setRefreshTokenHash(userId, null);
  }

  me(userId: string): Promise<IUserView> {
    return this.usersService.findOne(userId);
  }

  /** Signs a new pair and makes its refresh token the only one accepted for this user. */
  private async issueTokens(user: IAuthUser): Promise<ITokenPair> {
    const payload: IJwtPayload = { sub: user.id, email: user.email, role: user.role };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        jwtid: randomUUID(),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }),
      }),
    ]);
    await this.credentials.setRefreshTokenHash(user.id, await argon2.hash(refreshToken));
    return { accessToken, refreshToken };
  }
}
