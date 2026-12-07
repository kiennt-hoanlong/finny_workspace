import { randomUUID } from 'node:crypto';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { User } from '@prisma/client';
import * as argon2 from 'argon2';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IJwtPayload } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { TSafeUser, UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import { LoginAttemptsService } from './login-attempts.service';
import { RegistrationOtpService } from './registration-otp.service';

export interface ITokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface IAuthResult extends ITokenPair {
  user: TSafeUser;
}

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash(randomUUID());

  constructor(
    private readonly usersService: UsersService,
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
    const user = await this.usersService.findByEmail(dto.email);
    // Always run one argon2 verification so unknown emails take as long as real ones.
    const passwordHash = user?.passwordHash ?? (await this.dummyHash);
    const passwordValid = await argon2.verify(passwordHash, dto.password);
    if (!user || !passwordValid) {
      const newLock = await this.loginAttempts.registerFailure(dto.email);
      if (newLock > 0) {
        throw new TooManyLoginAttemptsException(newLock);
      }
      throw new UnauthorizedException('Invalid credentials');
    }
    await this.loginAttempts.reset(dto.email);
    return { user: this.usersService.toSafe(user), ...(await this.issueTokens(user)) };
  }

  async refresh(refreshToken: string): Promise<ITokenPair> {
    let payload: IJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<IJwtPayload>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const user = await this.usersService.findById(payload.sub);
    if (!user?.refreshTokenHash || !(await argon2.verify(user.refreshTokenHash, refreshToken))) {
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.issueTokens(user);
  }

  logout(userId: string): Promise<void> {
    return this.usersService.setRefreshToken(userId, null);
  }

  me(userId: string): Promise<TSafeUser> {
    return this.usersService.findOne(userId);
  }

  private async issueTokens(user: Pick<User, 'id' | 'email' | 'role'>): Promise<ITokenPair> {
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
    await this.usersService.setRefreshToken(user.id, refreshToken);
    return { accessToken, refreshToken };
  }
}
