import {
  EApiErrorCode,
  EAuditAction,
  EAuditObjectType,
  EAuditRejectionReason,
  ECompanyStatus,
} from '@finny/shared';
import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SessionEndReason, UserStatus } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { RecordVersionsService, TWriteVerdict } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { LoginAttemptsService } from '../auth/login-attempts.service';
import { LoginFailureWindowService } from '../auth/login-failure-window.service';
import { PasswordConfirmationService } from '../auth/password-confirmation.service';
import { WorkingCompanyService } from '../auth/working-company.service';
import { renameLinkedEmployees } from '../employees/linked-employee-names';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { SessionsService } from '../sessions/sessions.service';
import { UpdateUserDto } from './dto/update-user.dto';
import { TemporaryPasswordMailService } from './temporary-password-mail.service';
import { ITemporaryPassword, TemporaryPasswordService } from './temporary-password.service';
import { orEmailTaken, userRefusal } from './user-admin.errors';
import { EMAIL_PROTECTED_ROLES, hasValidTemporaryPassword } from './user-admin.rules';
import { IUserDetailView } from './user-admin.view';
import { composeUserEntry, composeUserRejection } from './user-audit';
import { UserCredentialsService } from './user-credentials.service';
import { UserDirectoryService } from './user-directory.service';
import { UserScopeService } from './user-scope.service';

const CURRENT_SELECT = {
  email: true,
  name: true,
  phone: true,
  defaultCompanyId: true,
  status: true,
  mustChangePassword: true,
  tempPasswordUntil: true,
  updatedAt: true,
} as const satisfies Prisma.UserSelect;

type TCurrent = Prisma.UserGetPayload<{ select: typeof CURRENT_SELECT }>;

const HOLDS_EMAIL_PROTECTED_ROLE = {
  companyRoles: { some: { role: { in: [...EMAIL_PROTECTED_ROLES] } } },
} as const satisfies Prisma.UserWhereInput;

export interface IEditRequest {
  /** The caller's password, when the request carried one (QT-03b). */
  confirmPassword: string | undefined;
  audit: IAuditContext;
  path: string;
}

interface IEdit {
  id: string;
  dto: UpdateUserDto;
  current: TCurrent;
  /** The four editable fields as this save leaves them. */
  after: TEditable;
  /** Set when the change of email has to bring a new temporary password. */
  password: ITemporaryPassword | null;
}

interface IEditor {
  user: IAuthUser;
  /** How a control notice names the caller. */
  actor: string;
  audit: IAuditContext;
}

type TEditable = Pick<TCurrent, 'email' | 'name' | 'phone' | 'defaultCompanyId'>;

const editableOf = ({ email, name, phone, defaultCompanyId }: TEditable): TEditable => ({
  email,
  name,
  phone,
  defaultCompanyId,
});

/** Editing a user, the change of email included (FIN-01 UC 4.4, sequence diagram 12). */
@Injectable()
export class UserEditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: UserScopeService,
    private readonly directory: UserDirectoryService,
    private readonly credentials: UserCredentialsService,
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly passwordMail: TemporaryPasswordMailService,
    private readonly sessions: SessionsService,
    private readonly loginAttempts: LoginAttemptsService,
    private readonly failureWindow: LoginFailureWindowService,
    private readonly passwordConfirmation: PasswordConfirmationService,
    private readonly workingCompany: WorkingCompanyService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly auditLog: AuditLogService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * The save is one statement that only matches the account as the form was opened with
   * (`updatedAt`), so of two administrators saving the same page the second is refused. The same
   * statement refuses a new email for a protected role and a default company the owner may not
   * work in. A new email of someone else is confirmed with the caller's password first (QT-03b).
   */
  async update(
    user: IAuthUser,
    id: string,
    dto: UpdateUserDto,
    { confirmPassword, audit, path }: IEditRequest,
  ): Promise<IUserDetailView> {
    await this.scope.assertChangeable(user, id);
    const current = await this.prisma.user.findUnique({ where: { id }, select: CURRENT_SELECT });
    if (!current) {
      throw new NotFoundException('User not found');
    }
    // An old reading is refused before a password is asked for, or a wrong one counted.
    if ((await this.checkVersion(this.prisma, id, dto, current, audit)) === 'repeat') {
      return this.directory.findAfterChange(user, id);
    }
    const after = await this.resolveChange(user, id, dto, current);
    const changesEmail = after.email !== current.email;
    if (changesEmail) {
      await this.assertEmailMayChange(id, audit, path);
      if (id !== user.id) {
        await this.passwordConfirmation.confirm(user, confirmPassword, audit);
      }
    }
    // A temporary password that still works moves to the new address as a new one (QT-04 e); a
    // locked account gets none until it is unlocked (Bảng 3.7). Hashed before the transaction.
    const needsPassword =
      changesEmail && current.status === UserStatus.ACTIVE && hasValidTemporaryPassword(current);
    const edit: IEdit = {
      id,
      dto,
      current,
      after,
      password: needsPassword ? await this.temporaryPasswords.create() : null,
    };
    const editor = { user, actor: await this.scope.findActorName(user), audit };
    const todo = await orEmailTaken(() =>
      this.prisma.$transaction((tx) => this.save(tx, edit, editor)),
    );
    if (todo === null) {
      return this.directory.findAfterChange(user, id);
    }
    if (changesEmail) {
      await this.failureWindow.forget([current.email, after.email]);
    }
    if (edit.password) {
      await this.passwordMail.send({
        userId: id,
        email: after.email,
        password: edit.password.password,
        validUntil: edit.password.validUntil,
      });
    }
    this.notifications.dispatchAll(todo);
    return this.directory.findAfterChange(user, id);
  }

  /**
   * What the save writes. At an inactive working company only the email may change (FIN-01
   * QT-16.3 b lists the change of email, not the other fields): a form that changes anything else
   * is refused whole, and the other fields are written back as they are stored.
   */
  private async resolveChange(
    user: IAuthUser,
    id: string,
    dto: UpdateUserDto,
    current: TCurrent,
  ): Promise<TEditable> {
    const company = await this.workingCompany.findById(user.activeCompanyId);
    if (company?.isActive) {
      return editableOf(dto);
    }
    const keepsDefault =
      dto.defaultCompanyId === current.defaultCompanyId ||
      // The page shows no default company when the stored one may no longer be chosen.
      (dto.defaultCompanyId === null && !(await this.mayStillWorkAtDefault(id)));
    if (dto.name !== current.name || dto.phone !== current.phone || !keepsDefault) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        EApiErrorCode.CompanyInactive,
        'This company is inactive: of a user, only the email can be changed from it',
      );
    }
    return { ...editableOf(current), email: dto.email };
  }

  private async mayStillWorkAtDefault(id: string): Promise<boolean> {
    const found = await this.prisma.user.count({
      where: {
        id,
        defaultCompany: { status: ECompanyStatus.Active, userRoles: { some: { userId: id } } },
      },
    });
    return found > 0;
  }

  /**
   * Answers the notices to send; `null` when the caller had made this very save already, so that the
   * password made for it, never stored, is not mailed.
   */
  private async save(
    tx: Prisma.TransactionClient,
    edit: IEdit,
    editor: IEditor,
  ): Promise<string[] | null> {
    const { id, dto, current, after, password } = edit;
    const changesEmail = after.email !== current.email;
    const { count } = await tx.user.updateMany({
      where: {
        id,
        updatedAt: new Date(dto.updatedAt),
        ...(changesEmail ? { NOT: HOLDS_EMAIL_PROTECTED_ROLE } : {}),
        ...(after.defaultCompanyId === current.defaultCompanyId
          ? {}
          : this.mayWorkAt(after.defaultCompanyId)),
      },
      data: after,
    });
    if (count === 0) {
      return this.settleRefusedSave(tx, edit, editor.audit);
    }
    const todo = changesEmail ? await this.applyEmailChange(tx, edit, editor) : [];
    const renamed = await this.recordNameChange(tx, edit, editor.actor);
    const reissued = changesEmail && password !== null;
    const employeeEntries =
      after.name === current.name ? [] : await renameLinkedEmployees(tx, id, after.name);
    await this.auditLog.record(tx, editor.audit, [
      composeUserEntry(EAuditAction.Update, id, {
        relatedCompanyIds: await this.workingCompany.findRoleCompanyIds(tx, id),
        before: {
          ...editableOf(current),
          ...(reissued
            ? { tempPasswordUntil: current.tempPasswordUntil?.toISOString() ?? null }
            : {}),
        },
        after: {
          ...after,
          ...(reissued ? { tempPasswordUntil: password.validUntil.toISOString() } : {}),
        },
      }),
      ...employeeEntries,
    ]);
    return [...todo, ...renamed];
  }

  /** Bảng 3.3a: a new name of someone holding the director role is told to the other directors. */
  private async recordNameChange(
    tx: Prisma.TransactionClient,
    { id, current, after }: IEdit,
    actor: string,
  ): Promise<string[]> {
    if (after.name === current.name) {
      return [];
    }
    const recipients = await this.controlRecipients.findForDirectorChange(tx, id);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.NameChangedControl,
      payload: {
        actor,
        accountName: current.name,
        newName: after.name,
        at: new Date().toISOString(),
      },
    });
  }

  /**
   * Diagram 12, "Email thay đổi": the old address goes to the history, every session of the owner
   * ends, the temporary locks and counts of both addresses go (QT-05 h), both addresses are told
   * (QT-46.5), and the directors when the owner holds a watched role (Bảng 3.3a).
   */
  private async applyEmailChange(
    tx: Prisma.TransactionClient,
    { id, dto, current, password }: IEdit,
    { user, actor }: IEditor,
  ): Promise<string[]> {
    const change = {
      oldEmail: current.email,
      newEmail: dto.email,
      at: new Date().toISOString(),
    };
    await tx.userEmailHistory.create({
      data: { userId: id, email: current.email, usedUntil: new Date(), changedById: user.id },
    });
    await this.sessions.endAllOf(
      id,
      { reason: SessionEndReason.EMAIL_CHANGED, endedById: user.id },
      tx,
    );
    await this.loginAttempts.clear(tx, [current.email, dto.email]);
    if (password && !(await this.credentials.issueTemporaryPassword(tx, id, password))) {
      throw userRefusal.locked();
    }
    const noticeIds: string[] = [];
    for (const sendTo of [current.email, dto.email]) {
      noticeIds.push(
        await this.notifications.record(tx, {
          kind: ENotificationKind.EmailChanged,
          recipientUserId: id,
          payload: { ...change, sendTo },
        }),
      );
    }
    const recipients = await this.controlRecipients.findForAccountChange(tx, id);
    noticeIds.push(
      ...(await this.notifications.recordForAll(tx, recipients, {
        kind: ENotificationKind.EmailChangedControl,
        payload: { ...change, actor, accountName: dto.name },
      })),
    );
    return noticeIds;
  }

  /** FIN-01 mục 6 dòng 7: "Người dùng <họ tên>", called as after the change. */
  private checkVersion(
    tx: Prisma.TransactionClient,
    id: string,
    dto: UpdateUserDto,
    stored: TEditable & Pick<TCurrent, 'updatedAt'>,
    audit: IAuditContext,
  ): Promise<TWriteVerdict> {
    return this.versions.assertFresh(
      tx,
      {
        objectType: EAuditObjectType.User,
        objectId: id,
        actions: [EAuditAction.Update, EAuditAction.EmergencyLock, EAuditAction.Create],
        names: [stored.name],
        updatedAt: stored.updatedAt,
      },
      dto.updatedAt,
      audit,
      dto.email === stored.email &&
        dto.name === stored.name &&
        dto.phone === stored.phone &&
        dto.defaultCompanyId === stored.defaultCompanyId,
    );
  }

  /** The save matched no row: which of its conditions refused it, or the same save went first. */
  private async settleRefusedSave(
    tx: Prisma.TransactionClient,
    { id, dto, current }: IEdit,
    audit: IAuditContext,
  ): Promise<null> {
    const row = await tx.user.findUnique({ where: { id }, select: CURRENT_SELECT });
    if (!row) {
      throw new NotFoundException('User not found');
    }
    if ((await this.checkVersion(tx, id, dto, row, audit)) === 'repeat') {
      return null;
    }
    const isProtected =
      dto.email !== current.email &&
      (await tx.user.count({ where: { id, ...HOLDS_EMAIL_PROTECTED_ROLE } })) > 0;
    throw isProtected ? userRefusal.emailChangeForbidden() : userRefusal.defaultCompanyNotAllowed();
  }

  /** UC 4.4, 3e (a hard lock of Bảng 3.1a): logged as refused before the caller is answered. */
  private async assertEmailMayChange(
    id: string,
    audit: IAuditContext,
    path: string,
  ): Promise<void> {
    const isProtected = await this.prisma.user.count({
      where: { id, ...HOLDS_EMAIL_PROTECTED_ROLE },
    });
    if (isProtected === 0) {
      return;
    }
    await this.auditLog.recordRejection(
      audit,
      composeUserRejection(id, {
        path,
        attempted: 'change the email of a director, chief accountant or accountant',
        reason: EAuditRejectionReason.HardLock,
      }),
    );
    throw userRefusal.emailChangeForbidden();
  }

  private mayWorkAt(companyId: string | null): Prisma.UserWhereInput {
    return companyId === null
      ? {}
      : { companyRoles: { some: { companyId, company: { status: ECompanyStatus.Active } } } };
  }
}
