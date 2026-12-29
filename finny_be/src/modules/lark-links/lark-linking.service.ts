import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  ELarkLinkSource,
  EPermissionAction,
  ILarkLink,
  ILarkLinkCandidate,
  ILarkLinkStart,
  ILarkLinkStatus,
  ILarkUnlinkResult,
  LARK_LINK_RETURN_PATH,
} from '@finny/shared';
import { HttpStatus, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { TEnv } from '../../config/env.schema';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { ELarkFailure, LarkError } from '../../lark/lark-error';
import { ILarkSignedInUser, LarkService } from '../../lark/lark.service';
import { PermissionsService } from '../access-control/permissions.service';
import { ILarkLinkView } from '../lark-accounts/lark-link.view';
import { LarkLinksService } from '../lark-accounts/lark-links.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { UserScopeService } from '../users/user-scope.service';
import { ILinkActor, LarkLinkChangesService } from './lark-link-changes.service';
import { LarkLinkRequestsService, TLinkCandidate } from './lark-link-requests.service';

const refusal = (status: HttpStatus, code: EApiErrorCode, message: string): AppException =>
  new AppException(status, code, message);

const notConnected = (): AppException =>
  refusal(HttpStatus.CONFLICT, EApiErrorCode.LarkNotConnected, 'Lark is not set up');
const invalidState = (): AppException =>
  refusal(
    HttpStatus.CONFLICT,
    EApiErrorCode.LarkLinkStateInvalid,
    'This is not the answer to a request this session made',
  );
const accountTaken = (): AppException =>
  refusal(
    HttpStatus.CONFLICT,
    EApiErrorCode.LarkAccountTaken,
    'Another user is linked to this Lark account',
  );
const linkChanged = (): AppException =>
  refusal(HttpStatus.CONFLICT, EApiErrorCode.LarkLinkChanged, 'The link was changed meanwhile');

const toLink = (link: ILarkLinkView): ILarkLink => ({
  displayName: link.displayName,
  email: link.larkEmail,
  openId: link.openId,
  source: link.source,
  canSignIn: link.canSignIn,
});

const REMOVE_OTHERS = composePermissionCode(EAuditModule.Fin04, EPermissionAction.Delete);

/**
 * "Liên kết tài khoản Lark" (FIN-04 UC-03). A user links, changes and removes their own Lark
 * account; an administrator can only remove someone else's. The person proves the Lark account
 * is theirs by signing in to Lark: Finny never takes an id of Lark from the browser.
 */
@Injectable()
export class LarkLinkingService {
  private readonly logger = new Logger(LarkLinkingService.name);

  /** Where Lark sends the person back; `null` while the address of the web app is not set. */
  private readonly returnUrl: string | null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly lark: LarkService,
    private readonly links: LarkLinksService,
    private readonly requests: LarkLinkRequestsService,
    private readonly changes: LarkLinkChangesService,
    private readonly notifications: NotificationsService,
    private readonly permissions: PermissionsService,
    private readonly scope: UserScopeService,
    private readonly sessions: SessionsService,
    config: ConfigService<TEnv, true>,
  ) {
    const webAppUrl = config.get('WEB_APP_URL', { infer: true });
    this.returnUrl = webAppUrl === '' ? null : `${webAppUrl}${LARK_LINK_RETURN_PATH}`;
  }

  /**
   * The link of the caller. A link they confirmed is told as news at the first login after it, so
   * that someone who did not make it can remove it (FIN-04 "Đăng nhập lần kế tiếp sau khi tự liên kết").
   */
  async findStatus(user: IAuthUser): Promise<ILarkLinkStatus> {
    const link = await this.links.findCurrentOf(user.id);
    const confirmedAt = link?.confirmedAt ?? null;
    const isNews =
      link !== null &&
      confirmedAt !== null &&
      (await this.sessions.isFirstOpenedSince(user.sessionId, user.id, confirmedAt));
    return {
      isLarkConnected: this.isConnected,
      link: link && toLink(link),
      linkedSinceLastLogin:
        isNews && confirmedAt
          ? { displayName: link.displayName, at: confirmedAt.toISOString() }
          : null,
    };
  }

  /** Step 3, once the password was confirmed: where the person signs in to Lark. */
  async start(user: IAuthUser): Promise<ILarkLinkStart> {
    const redirectUri = this.assertConnected();
    const { state, codeChallenge } = await this.requests.start({
      userId: user.id,
      sessionId: user.sessionId,
    });
    return { authorizeUrl: this.lark.composeAuthorizeUrl({ redirectUri, state, codeChallenge }) };
  }

  /**
   * Step 4: Lark sent the person back. Only the answer to a request of this very session counts
   * (E7); then the account is checked before the person is asked anything.
   */
  async receive(user: IAuthUser, code: string, state: string): Promise<ILarkLinkCandidate> {
    const redirectUri = this.assertConnected();
    const started = await this.requests.takeStarted(state);
    if (!started || started.userId !== user.id || started.sessionId !== user.sessionId) {
      throw invalidState();
    }
    const person = await this.identify(code, redirectUri, started.codeVerifier);
    const own = await this.links.findCurrentOf(user.id);
    await this.assertLinkable(user.id, person.openId, own);
    const candidate: TLinkCandidate = {
      userId: user.id,
      sessionId: user.sessionId,
      openId: person.openId,
      unionId: person.unionId,
      displayName: person.name ?? person.email ?? person.openId,
      email: person.email,
    };
    return {
      token: await this.requests.keepCandidate(candidate),
      displayName: candidate.displayName,
      email: candidate.email,
      openId: candidate.openId,
      replacesDisplayName: own && own.openId !== person.openId ? own.displayName : null,
    };
  }

  /** Steps 5 and 6: the person pressed "Liên kết" or "Đổi liên kết". Checked again as it is saved. */
  async confirm(user: IAuthUser, token: string, audit: IAuditContext): Promise<ILarkLinkStatus> {
    const candidate = await this.requests.takeCandidate(token);
    if (!candidate || candidate.userId !== user.id || candidate.sessionId !== user.sessionId) {
      throw invalidState();
    }
    const actor = await this.describeActor(user, audit, null);
    const now = new Date();
    try {
      const saved = await this.prisma.$transaction((tx) =>
        this.changes.confirm(tx, actor, candidate, now),
      );
      if (!saved) {
        throw accountTaken();
      }
      this.notifications.dispatchAll(saved.noticeIds);
      return {
        isLarkConnected: this.isConnected,
        link: toLink(saved.link),
        linkedSinceLastLogin: null,
      };
    } catch (error) {
      // Two people confirmed the same account at once: the index let one through.
      throw isUniqueViolation(error) ? accountTaken() : error;
    }
  }

  /** A5: the user removes their own link, their password confirmed. */
  removeOwn(
    user: IAuthUser,
    shouldLogoutPhones: boolean,
    audit: IAuditContext,
  ): Promise<ILarkUnlinkResult> {
    return this.remove(user, user.id, shouldLogoutPhones, audit, null);
  }

  /**
   * FIN-01 "Luồng gỡ liên kết Lark": an administrator removes the link of someone else, within
   * the reach of "Khóa tài khoản". Their own link they remove on their own screen.
   */
  async removeFor(
    user: IAuthUser,
    targetUserId: string,
    shouldLogoutPhones: boolean,
    audit: IAuditContext,
  ): Promise<ILarkUnlinkResult> {
    if (targetUserId === user.id) {
      throw new NotFoundException('User not found');
    }
    await this.scope.assertChangeable(user, targetUserId);
    return this.remove(user, targetUserId, shouldLogoutPhones, audit, user.activeCompanyId);
  }

  private get isConnected(): boolean {
    return this.lark.isConfigured && this.returnUrl !== null;
  }

  private assertConnected(): string {
    if (!this.lark.isConfigured || this.returnUrl === null) {
      throw notConnected();
    }
    return this.returnUrl;
  }

  /** Who signed in to Lark, of the organisation of the Finny app only (E2, E5). */
  private async identify(
    code: string,
    redirectUri: string,
    codeVerifier: string,
  ): Promise<ILarkSignedInUser> {
    try {
      const person = await this.lark.exchangeCode({ code, redirectUri, codeVerifier });
      if (person.tenantKey !== (await this.lark.findTenantKey())) {
        throw refusal(
          HttpStatus.CONFLICT,
          EApiErrorCode.LarkAccountOutsideOrganisation,
          'The Lark account belongs to another organisation',
        );
      }
      return person;
    } catch (error) {
      if (!(error instanceof LarkError)) {
        throw error;
      }
      this.logger.warn(`Lark did not confirm a sign-in: ${error.message}`);
      throw error.kind === ELarkFailure.NotConfigured
        ? notConnected()
        : refusal(
            HttpStatus.CONFLICT,
            EApiErrorCode.LarkSignInFailed,
            'Lark did not confirm the sign-in',
          );
    }
  }

  /** The checks of step 4, before the person is asked to confirm (E3, E4). */
  private async assertLinkable(
    userId: string,
    openId: string,
    own: ILarkLinkView | null,
  ): Promise<void> {
    if (own?.openId === openId && own.source === ELarkLinkSource.Self && own.canSignIn) {
      throw refusal(
        HttpStatus.CONFLICT,
        EApiErrorCode.LarkAccountAlreadyLinked,
        'This Lark account is already linked to the caller',
      );
    }
    const holder = await this.links.findHolderOf(openId);
    const isTaken =
      holder !== null &&
      holder.link.userId !== userId &&
      holder.link.source === ELarkLinkSource.Self &&
      !holder.isHolderLocked;
    if (isTaken) {
      throw accountTaken();
    }
  }

  private async remove(
    user: IAuthUser,
    subjectId: string,
    shouldLogoutPhones: boolean,
    audit: IAuditContext,
    actingAtCompanyId: string | null,
  ): Promise<ILarkUnlinkResult> {
    const actor = await this.describeActor(user, audit, actingAtCompanyId);
    const now = new Date();
    const removed = await this.prisma.$transaction(async (tx) => {
      const subject = await tx.user.findUnique({
        where: { id: subjectId },
        select: { id: true, name: true },
      });
      return subject && this.changes.remove(tx, actor, subject, now);
    });
    if (!removed) {
      throw linkChanged();
    }
    this.notifications.dispatchAll(removed.noticeIds);
    if (!shouldLogoutPhones) {
      return { hasLoggedOutPhones: null };
    }
    return { hasLoggedOutPhones: await this.logoutPhones(removed.link.openId) };
  }

  /** E12: the link is removed whatever Lark answers; the person is told when Lark did not. */
  private async logoutPhones(openId: string): Promise<boolean> {
    try {
      await this.lark.logoutPhones(openId);
      return true;
    } catch (error) {
      this.logger.warn(`Lark did not sign ${openId} out of its phones: ${String(error)}`);
      return false;
    }
  }

  /**
   * As a control notice names whoever did it: their name, and for an administrator who acts on
   * someone else the role that let them, "{họ tên} (Quản trị)".
   */
  private async describeActor(
    user: IAuthUser,
    audit: IAuditContext,
    actingAtCompanyId: string | null,
  ): Promise<ILinkActor> {
    const name =
      actingAtCompanyId === null
        ? await this.scope.findActorName(user)
        : await this.permissions.composeActorLabel(
            this.prisma,
            user.id,
            actingAtCompanyId,
            REMOVE_OTHERS,
          );
    return { userId: user.id, name, sessionId: user.sessionId, audit };
  }
}
