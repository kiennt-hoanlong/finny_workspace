import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ILoginNotice,
  ISessionState,
  ITokenPair,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { LoginFailureReason, SessionEndReason, UserStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { AppException } from '../../common/exceptions/app.exception';
import { TooManyLoginAttemptsException } from '../../common/exceptions/too-many-login-attempts.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser, IJwtPayload } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SessionsService } from '../sessions/sessions.service';
import { TUserCredentials, UserCredentialsService } from '../users/user-credentials.service';
import { IUserView } from '../users/user.view';
import { UsersService } from '../users/users.service';
import { ILoginEmail, readLoginEmail } from './auth.rules';
import { LoginDto } from './dto/login.dto';
import { ILock, LoginAttemptsService } from './login-attempts.service';
import { WorkingCompanyService } from './working-company.service';

export type TSessionUserView = IUserView & ISessionState;

export interface ILoginView extends ITokenPair {
  user: TSessionUserView;
  notice: ILoginNotice | null;
}

export const TEMP_LOCK_NOTICE_KIND = 'TEMP_LOCK';

/** An account gets at most one temporary-lock notice in this long (FIN-01 QT-05 b). */
const NOTICE_INTERVAL_MS = 60 * 60 * 1000;

const UNKNOWN_IP = '0.0.0.0';

type TRefusalCodes = readonly [EApiErrorCode, EApiErrorCode];

const ACCOUNT_LOCKED: TRefusalCodes = [
  EApiErrorCode.AccountLocked,
  EApiErrorCode.AccountLockedAdministrator,
];
const TEMPORARY_PASSWORD_EXPIRED: TRefusalCodes = [
  EApiErrorCode.TemporaryPasswordExpired,
  EApiErrorCode.TemporaryPasswordExpiredAdministrator,
];

const invalidCredentials = (): AppException =>
  new AppException(
    HttpStatus.UNAUTHORIZED,
    EApiErrorCode.InvalidCredentials,
    'Invalid credentials',
  );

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

const hasExpiredTemporaryPassword = (user: TUserCredentials): boolean =>
  user.mustChangePassword &&
  user.tempPasswordUntil !== null &&
  user.tempPasswordUntil.getTime() <= Date.now();

interface ILoginTryContext {
  email: ILoginEmail;
  emailHash: string;
  ip: string;
  userId: string | null;
  audit: IAuditContext;
}

@Injectable()
export class AuthService {
  private readonly dummyHash = argon2.hash(randomUUID());

  constructor(
    private readonly prisma: PrismaService,
    private readonly usersService: UsersService,
    private readonly credentials: UserCredentialsService,
    private readonly sessions: SessionsService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService<TEnv, true>,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * FIN-01 UC 4.1. The order of the checks is fixed (sequence diagram 1): temporary lock, then
   * email and password together, and only with the right password the state of the account. That
   * order is what keeps an answer from revealing whether an email has an account.
   */
  async login(dto: LoginDto, audit: IAuditContext): Promise<ILoginView> {
    const email = readLoginEmail(dto.email);
    const emailHash = LoginAttemptsService.hashEmail(email.normalized);
    const ip = audit.ip ?? UNKNOWN_IP;
    // Taken before the password is looked at, so a burst of guesses cannot outrun the limit.
    const attempt = await this.loginAttempts.begin(emailHash, ip);
    const found = email.isValid ? await this.credentials.findByEmail(email.normalized) : null;
    const tryContext: ILoginTryContext = { email, emailHash, ip, userId: found?.id ?? null, audit };

    if (attempt.lockedUntil) {
      await this.recordFailure(tryContext, LoginFailureReason.TEMP_LOCKED);
      throw new TooManyLoginAttemptsException(EApiErrorCode.LoginLocked, attempt.lockedUntil);
    }
    if (attempt.isOverLimit) {
      await this.recordFailure(tryContext, LoginFailureReason.TEMP_LOCKED);
      throw this.lockedError(await this.startLock(tryContext));
    }

    // Always run one argon2 verification so unknown emails take as long as real ones.
    const passwordHash = found?.passwordHash ?? (await this.dummyHash);
    const isPasswordRight = await argon2.verify(passwordHash, dto.password);
    if (!found || !isPasswordRight) {
      await this.recordFailure(tryContext, this.wrongCredentialsReason(email, found));
      const lock = attempt.isLast ? await this.startLock(tryContext) : null;
      throw lock?.isStarter ? this.lockedError(lock) : invalidCredentials();
    }

    if (found.status === UserStatus.LOCKED) {
      throw await this.refuse(tryContext, LoginFailureReason.ACCOUNT_LOCKED, ACCOUNT_LOCKED);
    }
    if (hasExpiredTemporaryPassword(found)) {
      throw await this.refuse(
        tryContext,
        LoginFailureReason.TEMP_PASSWORD_EXPIRED,
        TEMPORARY_PASSWORD_EXPIRED,
      );
    }
    const session = await this.openSession(found, tryContext);
    if (!session) {
      // The password was replaced, or the account locked, while this one was being checked.
      await this.recordFailure(tryContext, LoginFailureReason.WRONG_PASSWORD);
      throw invalidCredentials();
    }
    return session;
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
      await this.sessions.end(sessionId, { reason: SessionEndReason.REFRESH_REUSED });
      throw invalidRefreshToken();
    }

    const tokens = await this.signTokens(session.userId, sessionId);
    const isRotated = await this.sessions.rotate(
      sessionId,
      presented,
      hashToken(tokens.refreshToken),
    );
    if (!isRotated) {
      // Two requests exchanged the same token at the same moment; the other one's pair stands.
      throw invalidRefreshToken();
    }
    return tokens;
  }

  /** Ends the session the caller's access token belongs to; other devices stay signed in. */
  logout(user: IAuthUser): Promise<void> {
    return this.sessions.end(user.sessionId, {
      reason: SessionEndReason.LOGOUT,
      endedById: user.id,
    });
  }

  async me(user: IAuthUser): Promise<TSessionUserView> {
    const [view, activeCompany] = await Promise.all([
      this.usersService.findOne(user.id),
      this.workingCompany.findById(user.activeCompanyId),
    ]);
    return { ...view, activeCompany, mustChangePassword: user.mustChangePassword };
  }

  private lockedError(lock: ILock | null): AppException {
    // No lock left: a login from this pair went through meanwhile. The caller simply tries again.
    return new TooManyLoginAttemptsException(
      lock?.isStarter ? EApiErrorCode.LoginLockStarted : EApiErrorCode.LoginLocked,
      lock?.lockedUntil ?? new Date(),
    );
  }

  private wrongCredentialsReason(
    email: ILoginEmail,
    found: TUserCredentials | null,
  ): LoginFailureReason {
    if (!email.isValid) {
      return LoginFailureReason.INVALID_EMAIL;
    }
    return found ? LoginFailureReason.WRONG_PASSWORD : LoginFailureReason.UNKNOWN_EMAIL;
  }

  private recordFailure(
    { email, ip, userId }: ILoginTryContext,
    failureReason: LoginFailureReason,
  ): Promise<void> {
    return this.loginAttempts.record({ emailInput: email.stored, userId, ip, failureReason });
  }

  /**
   * The password was right, so the answer may say what is wrong with the account, and say it
   * differently to an administrator. Returns the error for the caller to throw.
   */
  private async refuse(
    tryContext: ILoginTryContext,
    reason: LoginFailureReason,
    [code, administratorCode]: TRefusalCodes,
  ): Promise<AppException> {
    const { emailHash, ip, userId } = tryContext;
    await this.loginAttempts.giveBack(emailHash, ip);
    await this.recordFailure(tryContext, reason);
    const isAdministrator = userId !== null && (await this.workingCompany.isAdministrator(userId));
    return new AppException(
      HttpStatus.FORBIDDEN,
      isAdministrator ? administratorCode : code,
      'This account cannot sign in',
    );
  }

  /**
   * Locks the pair once it is at the limit. The lock, its audit line and the notice to the account
   * owner are saved together, by the one try that started the lock.
   */
  private startLock({
    email,
    emailHash,
    ip,
    userId,
    audit,
  }: ILoginTryContext): Promise<ILock | null> {
    return this.prisma.serializable(async (tx) => {
      const lock = await this.loginAttempts.lock(tx, emailHash, ip);
      if (!lock?.isStarter) {
        return lock;
      }
      const lockedUntil = lock.lockedUntil.toISOString();
      await this.auditLog.record(
        tx,
        // The system locks, not the person typing.
        { ...audit, actorId: null, companyId: null },
        {
          action: EAuditAction.TempLock,
          objectType: EAuditObjectType.User,
          module: EAuditModule.Fin01,
          objectId: userId,
          companyId: null,
          relatedCompanyIds:
            userId === null ? [] : await this.workingCompany.findRoleCompanyIds(tx, userId),
          after: { email: email.stored, ip, lockedUntil },
        },
      );
      if (userId !== null) {
        const recentNotices = await tx.notificationOutbox.count({
          where: {
            kind: TEMP_LOCK_NOTICE_KIND,
            recipientUserIds: { has: userId },
            createdAt: { gt: new Date(Date.now() - NOTICE_INTERVAL_MS) },
          },
        });
        if (recentNotices === 0) {
          await tx.notificationOutbox.create({
            data: {
              kind: TEMP_LOCK_NOTICE_KIND,
              recipientUserIds: [userId],
              payload: { email: email.stored, ip, lockedUntil },
            },
          });
        }
      }
      return lock;
    });
  }

  /**
   * Steps 4 and 5 of the main flow, saved together: a login is either all there or not at all.
   * `null`: the account is no longer the one whose password was checked, and nothing was saved.
   */
  private async openSession(
    found: TUserCredentials,
    { email, emailHash, ip, audit }: ILoginTryContext,
  ): Promise<ILoginView | null> {
    const sessionId = randomUUID();
    const tokens = await this.signTokens(found.id, sessionId);
    const choice = await this.prisma.$transaction(async (tx) => {
      const chosen = await this.workingCompany.chooseAtLogin(tx, found.id, found.defaultCompanyId);
      // The password and the state of the account were read before the slow check of the
      // password: an administrator may have replaced the password or locked the account since.
      if (!(await this.credentials.confirmSignIn(tx, found))) {
        return null;
      }
      await this.loginAttempts.reset(tx, emailHash, ip);
      await this.sessions.start(tx, {
        id: sessionId,
        userId: found.id,
        refreshTokenHash: hashToken(tokens.refreshToken),
        activeCompanyId: chosen.activeCompany?.id ?? null,
        ip,
        userAgent: audit.userAgent,
      });
      await this.loginAttempts.record(
        { emailInput: email.stored, userId: found.id, ip, failureReason: null },
        tx,
      );
      await this.auditLog.record(
        tx,
        { ...audit, actorId: found.id },
        { action: EAuditAction.Login, objectType: EAuditObjectType.Session, companyId: null },
      );
      return chosen;
    });
    if (!choice) {
      return null;
    }
    const user = await this.usersService.findOne(found.id);
    return {
      user: {
        ...user,
        activeCompany: choice.activeCompany,
        mustChangePassword: found.mustChangePassword,
      },
      notice: choice.notice,
      ...tokens,
    };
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
}
