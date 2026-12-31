import { createHash, randomUUID, timingSafeEqual } from 'node:crypto';
import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  ELoginMethod,
  ELoginNotice,
  ILoginNotice,
  ISessionAccess,
  ISessionState,
  ITokenPair,
  IWorkingCompany,
  withoutAdministratorRefusals,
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
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { SessionsService } from '../sessions/sessions.service';
import { TUserCredentials, UserCredentialsService } from '../users/user-credentials.service';
import { IUserView } from '../users/user.view';
import { UsersService } from '../users/users.service';
import { ILoginEmail, readLoginEmail } from './auth.rules';
import { LoginDto } from './dto/login.dto';
import { LarkOpenTicketsService } from './lark-open-tickets.service';
import { LoginAlertService } from './login-alert.service';
import { ILock, LoginAttemptsService, UNKNOWN_IP } from './login-attempts.service';
import { LoginFailureWindowService } from './login-failure-window.service';
import { sessionEndedByRoleChange } from './session-ended';
import { TemporaryLockService } from './temporary-lock.service';
import { WorkingCompanyService } from './working-company.service';

export type TSessionUserView = IUserView & ISessionState;

export interface ILoginView extends ITokenPair {
  user: TSessionUserView;
  notice: ILoginNotice | null;
}

type TRefusalCodes = readonly [EApiErrorCode, EApiErrorCode];

const ACCOUNT_LOCKED: TRefusalCodes = [
  EApiErrorCode.AccountLocked,
  EApiErrorCode.AccountLockedAdministrator,
];
/** An administrator reads the same: no one can unlock the account of who resigned (QT-10 f). */
const ACCOUNT_LOCKED_RESIGNED: TRefusalCodes = [
  EApiErrorCode.AccountLockedResigned,
  EApiErrorCode.AccountLockedResigned,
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

export interface ILoginTryContext {
  email: ILoginEmail;
  emailHash: string;
  ip: string;
  userId: string | null;
  audit: IAuditContext;
  /** FIN-04: the Lark account that has Finny open, when the login is made inside Lark. */
  larkOpenId?: string | null;
}

/** How the checks of a login ended. Returned, not thrown: an answer may still have to wait. */
type TLoginOutcome =
  | { view: ILoginView }
  | { refusal: AppException }
  | {
      refusal: AppException;
      /** The try counts as a wrong password of the email. `ownerId`: who may be told of it. */
      wrongTry: { ownerId: string | null };
    };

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
    private readonly temporaryLock: TemporaryLockService,
    private readonly failureWindow: LoginFailureWindowService,
    private readonly loginAlert: LoginAlertService,
    private readonly permissions: PermissionsService,
    private readonly auditLog: AuditLogService,
    private readonly larkTickets: LarkOpenTicketsService,
  ) {}

  /**
   * FIN-01 UC 4.1, with step 3f around the checks: an email with many wrong passwords within the
   * hour is answered later, whatever the answer, and its owner is told.
   *
   * The count is read before anything is written, so a Redis that fails refuses the login with
   * nothing half done, and once a session is saved no command to Redis is left to fail.
   */
  async login(dto: LoginDto, audit: IAuditContext): Promise<ILoginView> {
    const email = readLoginEmail(dto.email);
    const emailHash = LoginAttemptsService.hashEmail(email.normalized);
    const ip = audit.ip ?? UNKNOWN_IP;
    let failures = await this.failureWindow.count(emailHash);
    // Read before the checks, like the count above: once a session is saved nothing may fail.
    const larkOpenId = dto.larkTicket ? await this.larkTickets.read(dto.larkTicket) : null;
    const outcome = await this.check(dto.password, { email, emailHash, ip, audit, larkOpenId });
    if ('wrongTry' in outcome) {
      const recent = await this.failureWindow.record(emailHash, ip);
      this.loginAlert.tellOwner(outcome.wrongTry.ownerId, recent);
      failures = recent.count;
    }
    await this.loginAlert.holdBack(failures);
    if ('refusal' in outcome) {
      throw outcome.refusal;
    }
    return outcome.view;
  }

  /**
   * The order of the checks is fixed (sequence diagram 1): temporary lock, then email and password
   * together, and only with the right password the state of the account. That order is what keeps
   * an answer from revealing whether an email has an account.
   */
  private async check(
    password: string,
    { email, emailHash, ip, audit, larkOpenId }: Omit<ILoginTryContext, 'userId'>,
  ): Promise<TLoginOutcome> {
    // Taken before the password is looked at, so a burst of guesses cannot outrun the limit.
    const attempt = await this.loginAttempts.begin(emailHash, ip);
    const found = email.isValid ? await this.credentials.findByEmail(email.normalized) : null;
    const tryContext: ILoginTryContext = {
      email,
      emailHash,
      ip,
      userId: found?.id ?? null,
      audit,
      larkOpenId,
    };

    if (attempt.lockedUntil) {
      await this.recordFailure(tryContext, LoginFailureReason.TEMP_LOCKED);
      return {
        refusal: new TooManyLoginAttemptsException(EApiErrorCode.LoginLocked, attempt.lockedUntil),
      };
    }
    if (attempt.isOverLimit) {
      await this.recordFailure(tryContext, LoginFailureReason.TEMP_LOCKED);
      return { refusal: this.temporaryLock.toError(await this.startLock(tryContext)) };
    }

    // Always run one argon2 verification so unknown emails take as long as real ones.
    const passwordHash = found?.passwordHash ?? (await this.dummyHash);
    const isPasswordRight = await argon2.verify(passwordHash, password);
    if (!found || !isPasswordRight) {
      await this.recordFailure(tryContext, this.wrongCredentialsReason(email, found));
      const lock = attempt.isLast ? await this.startLock(tryContext) : null;
      return {
        refusal: lock?.isStarter ? this.temporaryLock.toError(lock) : invalidCredentials(),
        wrongTry: { ownerId: found?.status === UserStatus.ACTIVE ? found.id : null },
      };
    }

    if (found.status === UserStatus.LOCKED) {
      const hasResigned = await this.usersService.hasResigned(found.id);
      return {
        refusal: await this.refuse(
          tryContext,
          LoginFailureReason.ACCOUNT_LOCKED,
          hasResigned ? ACCOUNT_LOCKED_RESIGNED : ACCOUNT_LOCKED,
        ),
      };
    }
    if (hasExpiredTemporaryPassword(found)) {
      return {
        refusal: await this.refuse(
          tryContext,
          LoginFailureReason.TEMP_PASSWORD_EXPIRED,
          TEMPORARY_PASSWORD_EXPIRED,
        ),
      };
    }
    const view = await this.openSession(found, tryContext, ELoginMethod.Password);
    if (!view) {
      // The password was replaced, or the account locked, while this one was being checked: what
      // was read of the account no longer holds, so nobody is told on the strength of it.
      await this.recordFailure(tryContext, LoginFailureReason.WRONG_PASSWORD);
      return { refusal: invalidCredentials(), wrongTry: { ownerId: null } };
    }
    return { view };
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
    if (typeof sessionId !== 'string') {
      throw invalidRefreshToken();
    }
    const session = await this.sessions.findForRefresh(sessionId);
    if (!session) {
      throw await this.toRefreshRefusal(sessionId);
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
      // Two requests exchanged the same token at the same moment, and the other one's pair stands;
      // or the session ended meanwhile.
      throw await this.toRefreshRefusal(sessionId);
    }
    return tokens;
  }

  /** Why the session takes no refresh token any more: a change of roles is said, nothing else is. */
  private async toRefreshRefusal(sessionId: string): Promise<AppException> {
    return (await this.sessions.wasEndedByRoleChange(sessionId))
      ? sessionEndedByRoleChange()
      : invalidRefreshToken();
  }

  /** Ends the session the caller's access token belongs to; other devices stay signed in. */
  logout(user: IAuthUser): Promise<void> {
    return this.sessions.end(user.sessionId, {
      reason: SessionEndReason.LOGOUT,
      endedById: user.id,
    });
  }

  async me(user: IAuthUser): Promise<TSessionUserView> {
    const [view, activeCompany, access] = await Promise.all([
      this.usersService.findOne(user.id),
      this.workingCompany.findById(user.activeCompanyId),
      this.sessionAccess(user.id, user.activeCompanyId),
    ]);
    return {
      ...view,
      activeCompany,
      ...access,
      mustChangePassword: user.mustChangePassword,
      hasResigned: user.hasResigned,
    };
  }

  /** What the session may do now, for a tab that read `me` before the matrix changed (QT-33 d). */
  async findAccess(user: IAuthUser): Promise<ISessionAccess> {
    const access = await this.sessionAccess(user.id, user.activeCompanyId);
    return { activeCompanyId: user.activeCompanyId, ...access };
  }

  /**
   * The cells the session lists, for the pages to hide what the user may not do. The guards read
   * the matrix itself; the rules for an administrator are applied here as well (QT-31.5, FIN-03 §1),
   * and the session says the user is one, for the pages to give that reason. It also says who is an
   * active director, for the way to the list of users (FIN-01 QT-10a f). A session without a company
   * lists no cell of Hoàn Long either: whoever resigned may still hold roles on paper.
   */
  private async sessionAccess(
    userId: string,
    companyId: string | null,
  ): Promise<Omit<ISessionAccess, 'activeCompanyId'>> {
    const [held, heldAtRoot, isAdministrator, isActiveDirector] = await Promise.all([
      this.permissions.findHeld(userId, companyId),
      companyId === null ? [] : this.permissions.findHeldAtRoot(userId),
      this.workingCompany.isAdministrator(userId),
      this.workingCompany.isActiveDirector(userId),
    ]);
    return {
      permissions: isAdministrator ? withoutAdministratorRefusals(held) : held,
      rootPermissions: isAdministrator ? withoutAdministratorRefusals(heldAtRoot) : heldAtRoot,
      isAdministrator,
      isActiveDirector,
    };
  }

  findSelectableCompanies(user: IAuthUser): Promise<IWorkingCompany[]> {
    return this.workingCompany.findSelectable(user.id);
  }

  /** FIN-01 UC 4.3: the session moves only while the user holds a role at the company (3a). */
  async switchCompany(user: IAuthUser, companyId: string): Promise<TSessionUserView> {
    if (!(await this.sessions.switchCompany(user.sessionId, user.id, companyId))) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.NoRoleAtCompany,
        'You no longer hold a role at this company',
      );
    }
    return this.me({ ...user, activeCompanyId: companyId });
  }

  private startLock({ email, ...target }: ILoginTryContext): Promise<ILock | null> {
    return this.temporaryLock.start({ ...target, email: email.stored });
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
    return this.loginAttempts.record({
      emailInput: email.stored,
      userId,
      ip,
      method: ELoginMethod.Password,
      failureReason,
    });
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
   * Steps 4 and 5 of the main flow, saved together: a login is either all there or not at all.
   * `null`: the account is no longer the one that was checked, and nothing was saved. `method`
   * is how the person signed in: with their password, or through Lark without one (FIN-04
   * UC-04), which `LarkOpenService` decides.
   */
  async openSession(
    found: TUserCredentials,
    { email, emailHash, ip, audit, larkOpenId = null }: ILoginTryContext,
    method: ELoginMethod,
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
        larkOpenId,
      });
      await this.loginAttempts.record(
        {
          emailInput: email.stored,
          userId: found.id,
          ip,
          method,
          failureReason: null,
        },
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
    const activeCompanyId = choice.activeCompany?.id ?? null;
    const [user, access] = await Promise.all([
      this.usersService.findOne(found.id),
      this.sessionAccess(found.id, activeCompanyId),
    ]);
    return {
      user: {
        ...user,
        activeCompany: choice.activeCompany,
        ...access,
        mustChangePassword: found.mustChangePassword,
        hasResigned: choice.notice?.code === ELoginNotice.Resigned,
      },
      notice: choice.notice,
      ...tokens,
    };
  }

  /**
   * Who the live session behind a refresh token belongs to; `null` when the token is not one of
   * ours or the session has ended. The token is only read: it stays the one the session accepts.
   */
  async findSessionUser(refreshToken: string): Promise<IAuthUser | null> {
    try {
      const { sid } = await this.jwtService.verifyAsync<Partial<IJwtPayload>>(refreshToken, {
        secret: this.config.get('JWT_REFRESH_SECRET', { infer: true }),
      });
      return typeof sid === 'string' ? await this.sessions.findUser(sid) : null;
    } catch {
      return null;
    }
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
