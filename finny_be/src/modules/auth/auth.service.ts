import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import { EApiErrorCode, ITokenPair } from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IJwtPayload } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { SessionsService } from '../sessions/sessions.service';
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

/**
 * What the sessions table keeps of a refresh token. The token is long and random, so a plain
 * SHA-256 is enough: there is nothing to guess, unlike a password.
 */
const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');

const isSameHash = (left: string, right: string): boolean => {
  const [a, b] = [Buffer.from(left, 'hex'), Buffer.from(right, 'hex')];
  return a.length === b.length && timingSafeEqual(a, b);
};

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash(randomUUID());

  constructor(
    private readonly usersService: UsersService,
    private readonly credentials: UserCredentialsService,
    private readonly sessions: SessionsService,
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
    return { user, ...(await this.openSession(user.id)) };
  }

  async login(dto: LoginDto): Promise<IAuthResult> {
    // Taken before the password is looked at, so a burst of guesses cannot outrun the limit.
    const attempt = await this.loginAttempts.begin(dto.email);
    if (attempt.lockedFor > 0) {
      throw new TooManyLoginAttemptsException(attempt.lockedFor);
    }
    const found = await this.credentials.findByEmail(dto.email);
    // Always run one argon2 verification so unknown emails take as long as real ones.
    const passwordHash = found?.passwordHash ?? (await this.dummyHash);
    const passwordValid = await argon2.verify(passwordHash, dto.password);
    if (!found || !passwordValid) {
      if (attempt.locksOnFailure > 0) {
        throw new TooManyLoginAttemptsException(attempt.locksOnFailure);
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
      this.openSession(found.id),
    ]);
    return { user, ...tokens };
  }

  /**
   * Exchanges a refresh token for a new pair. Each token works once: the session then accepts
   * only the one handed out here.
   */
  async refresh(refreshToken: string): Promise<ITokenPair> {
    let payload: Partial<IJwtPayload>;
    try {
      payload = await this.jwtService.verifyAsync<Partial<IJwtPayload>>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
    } catch {
      throw invalidRefreshToken();
    }
    const sessionId = payload.sid;
    const session =
      typeof sessionId === 'string' ? await this.sessions.findForRefresh(sessionId) : null;
    if (typeof sessionId !== 'string' || !session) {
      throw invalidRefreshToken();
    }

    const presented = hashToken(refreshToken);
    if (!isSameHash(session.refreshTokenHash, presented)) {
      // A token of this session that was exchanged before: it leaked, or a client kept an old
      // copy. Nobody can tell which, so the session ends for whoever holds a token of it.
      await this.sessions.end(sessionId);
      throw invalidRefreshToken();
    }

    const tokens = await this.signTokens(session.user.id, sessionId);
    const rotated = await this.sessions.rotate(sessionId, {
      from: presented,
      to: hashToken(tokens.refreshToken),
      expiresAt: this.expiryOf(tokens.refreshToken),
    });
    if (!rotated) {
      // Two requests exchanged the same token at the same moment; the other one's pair stands.
      throw invalidRefreshToken();
    }
    return tokens;
  }

  /** Ends the session the caller's access token belongs to; other devices stay signed in. */
  logout(sessionId: string): Promise<void> {
    return this.sessions.end(sessionId);
  }

  me(userId: string): Promise<IUserView> {
    return this.usersService.findOne(userId);
  }

  private async openSession(userId: string): Promise<ITokenPair> {
    const id = randomUUID();
    const tokens = await this.signTokens(userId, id);
    await this.sessions.start({
      id,
      userId,
      refreshTokenHash: hashToken(tokens.refreshToken),
      expiresAt: this.expiryOf(tokens.refreshToken),
    });
    return tokens;
  }

  private async signTokens(userId: string, sessionId: string): Promise<ITokenPair> {
    const payload: IJwtPayload = { sub: userId, sid: sessionId };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_ACCESS_SECRET', { infer: true }),
        expiresIn: this.config.get('JWT_ACCESS_EXPIRES_IN', { infer: true }),
      }),
      this.jwtService.signAsync(payload, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
        // Makes two tokens signed in the same second differ, so each has its own hash.
        jwtid: randomUUID(),
        expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN', { infer: true }),
      }),
    ]);
    return { accessToken, refreshToken };
  }

  /** The session lives as long as its newest refresh token. */
  private expiryOf(refreshToken: string): Date {
    const { exp } = this.jwtService.decode<{ exp: number }>(refreshToken);
    return new Date(exp * 1000);
  }
}
