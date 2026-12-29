import {
  canRolesSignInByLark,
  EApiErrorCode,
  ELarkLoginHint,
  ELarkOpenOutcome,
  ELoginMethod,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LoginFailureReason, SessionEndReason, UserStatus } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { PrismaService } from '../../database/prisma.service';
import { ILarkSignedInUser, LarkService } from '../../lark/lark.service';
import { ILarkLinkView } from '../lark-accounts/lark-link.view';
import { LarkLinksService } from '../lark-accounts/lark-links.service';
import { SessionsService } from '../sessions/sessions.service';
import { TUserCredentials, UserCredentialsService } from '../users/user-credentials.service';
import { UsersService } from '../users/users.service';
import { readLoginEmail } from './auth.rules';
import { AuthService, ILoginView } from './auth.service';
import { LarkOpenTicketsService } from './lark-open-tickets.service';
import { LoginAttemptsService, UNKNOWN_IP } from './login-attempts.service';
import { WorkingCompanyService } from './working-company.service';

export type TLarkOpenView =
  | { outcome: typeof ELarkOpenOutcome.Continued }
  | { outcome: typeof ELarkOpenOutcome.SignedIn; login: ILoginView }
  | {
      outcome: typeof ELarkOpenOutcome.PasswordNeeded;
      hint: ELarkLoginHint;
      ticket: string | null;
      hasEndedSession: boolean;
    };

export interface ILarkOpening {
  /** The one-time code Lark gave the page; `undefined` when it gave none. */
  code: string | undefined;
  /** The refresh token of the session the browser holds, if it holds one. */
  refreshToken: string | undefined;
}

const isSameEmail = (left: string, right: string): boolean =>
  left.trim().toLowerCase() === right.trim().toLowerCase();

/**
 * "Mở Finny trong Lark" (FIN-04 UC-04): what happens when a page of Finny opens inside Lark.
 * Lark names who has it open; from there, a session that is open goes on or ends ("Kiểm lại
 * người mở"), and someone without a session is signed in without a password when all four
 * conditions hold, or shown the login screen.
 */
@Injectable()
export class LarkOpenService {
  private readonly logger = new Logger(LarkOpenService.name);

  private readonly timeoutMs: number;

  /** The app a page opened inside Lark names to Lark; `null` while Lark is not connected. */
  get appId(): string | null {
    return this.lark.isConfigured ? this.lark.appId : null;
  }

  constructor(
    private readonly prisma: PrismaService,
    private readonly lark: LarkService,
    private readonly links: LarkLinksService,
    private readonly auth: AuthService,
    private readonly sessions: SessionsService,
    private readonly credentials: UserCredentialsService,
    private readonly users: UsersService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly tickets: LarkOpenTicketsService,
    config: ConfigService<TEnv, true>,
  ) {
    this.timeoutMs = config.get('LARK_OPENER_TIMEOUT_SECONDS', { infer: true }) * 1000;
  }

  async open({ code, refreshToken }: ILarkOpening, audit: IAuditContext): Promise<TLarkOpenView> {
    const [session, opener] = await Promise.all([
      refreshToken ? this.auth.findSessionUser(refreshToken) : null,
      this.identify(code),
    ]);
    const hasEndedSession = session !== null && !(await this.continues(session, opener));
    if (session !== null && !hasEndedSession) {
      return { outcome: ELarkOpenOutcome.Continued };
    }
    if (!opener) {
      // Lark confirmed nobody: not a try at signing in, so nothing is recorded (A2).
      return this.askPassword(ELarkLoginHint.None, null, hasEndedSession);
    }
    const ticket = await this.tickets.issue(opener.openId);
    const holder = await this.links.findHolderOf(opener.openId);
    const found = holder && (await this.credentials.findById(holder.link.userId));
    if (!holder || !found) {
      return this.askPassword(ELarkLoginHint.NotLinked, ticket, hasEndedSession);
    }
    const hint = await this.findObstacle(found, holder.link, audit);
    if (hint !== null) {
      return this.askPassword(hint, ticket, hasEndedSession);
    }
    const login = await this.signIn(found, opener.openId, audit);
    return login
      ? { outcome: ELarkOpenOutcome.SignedIn, login }
      : this.askPassword(ELarkLoginHint.None, ticket, hasEndedSession);
  }

  /**
   * "Kiểm lại người mở khi đang có phiên": the session goes on only when Lark is open as an
   * account with the login email of its user, whatever the case. Any other account, one without
   * an email, or no answer from Lark, ends it. Answers whether it goes on.
   */
  private async continues(session: IAuthUser, opener: ILarkSignedInUser | null): Promise<boolean> {
    if (opener?.email && isSameEmail(opener.email, session.email)) {
      await this.sessions.setLarkOpener(session.sessionId, opener.openId);
      return true;
    }
    await this.sessions.end(session.sessionId, {
      reason: SessionEndReason.LARK_USER_CHANGED,
      endedById: null,
    });
    return false;
  }

  /**
   * "Điều kiện tự đăng nhập", in order, stopping at the first that fails: `null` when all four
   * hold. A locked account is refused here with the sentence of its lock (E1), and that counts
   * as a failed login through Lark.
   */
  private async findObstacle(
    found: TUserCredentials,
    link: ILarkLinkView,
    audit: IAuditContext,
  ): Promise<ELarkLoginHint | null> {
    const hasResigned = await this.users.hasResigned(found.id);
    if (found.status === UserStatus.LOCKED) {
      throw await this.refuseLocked(found.id, hasResigned, audit);
    }
    if (hasResigned) {
      // A4: the account is still open; its owner signs in to read their own profile.
      return ELarkLoginHint.None;
    }
    if (!link.canSignIn) {
      return ELarkLoginHint.LinkUnconfirmed;
    }
    if (found.mustChangePassword) {
      return ELarkLoginHint.None;
    }
    const roles = await this.prisma.userCompanyRole.findMany({
      where: { userId: found.id },
      select: { role: true },
    });
    return canRolesSignInByLark(roles.map(({ role }) => role)) ? null : ELarkLoginHint.None;
  }

  private async signIn(
    found: TUserCredentials,
    larkOpenId: string,
    audit: IAuditContext,
  ): Promise<ILoginView | null> {
    const { email } = await this.users.findOne(found.id);
    return this.auth.openSession(
      found,
      {
        email: readLoginEmail(email),
        emailHash: LoginAttemptsService.hashEmail(email),
        ip: audit.ip ?? UNKNOWN_IP,
        userId: found.id,
        audit,
        larkOpenId,
      },
      ELoginMethod.Lark,
    );
  }

  private async refuseLocked(
    userId: string,
    hasResigned: boolean,
    audit: IAuditContext,
  ): Promise<AppException> {
    const { email } = await this.users.findOne(userId);
    await this.loginAttempts.record({
      emailInput: email,
      userId,
      ip: audit.ip ?? UNKNOWN_IP,
      method: ELoginMethod.Lark,
      failureReason: LoginFailureReason.ACCOUNT_LOCKED,
    });
    let code: EApiErrorCode = EApiErrorCode.AccountLocked;
    if (hasResigned) {
      code = EApiErrorCode.AccountLockedResigned;
    } else if (await this.workingCompany.isAdministrator(userId)) {
      code = EApiErrorCode.AccountLockedAdministrator;
    }
    return new AppException(HttpStatus.FORBIDDEN, code, 'This account cannot sign in');
  }

  /**
   * Who has Finny open, as Lark says for the one-time code; `null` when Lark says nothing within
   * the time allowed, or names an account of another organisation.
   */
  private async identify(code: string | undefined): Promise<ILarkSignedInUser | null> {
    if (!code || !this.lark.isConfigured) {
      return null;
    }
    let timer: NodeJS.Timeout | undefined;
    const tooLate = new Promise<null>((resolve) => {
      timer = setTimeout(() => {
        resolve(null);
      }, this.timeoutMs);
    });
    try {
      return await Promise.race([this.exchange(code), tooLate]);
    } finally {
      clearTimeout(timer);
    }
  }

  private async exchange(code: string): Promise<ILarkSignedInUser | null> {
    try {
      const opener = await this.lark.exchangeCode({ code });
      return opener.tenantKey === (await this.lark.findTenantKey()) ? opener : null;
    } catch (error) {
      this.logger.warn(`Lark did not say who has Finny open: ${String(error)}`);
      return null;
    }
  }

  private askPassword(
    hint: ELarkLoginHint,
    ticket: string | null,
    hasEndedSession: boolean,
  ): TLarkOpenView {
    return { outcome: ELarkOpenOutcome.PasswordNeeded, hint, ticket, hasEndedSession };
  }
}
