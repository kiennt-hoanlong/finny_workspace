import {
  composePermissionCode,
  DEFAULT_ROLE_PERMISSIONS,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EAuditSource,
  ECompanyRole,
  EPermissionAction,
  normalizeEmail,
} from '@finny/shared';
import { Injectable, Logger } from '@nestjs/common';
import { CompanyRole, Prisma, UserStatus } from '@prisma/client';
import { composeSystemAuditContext } from '../../common/decorators/audit-context.decorator';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { chooseControlRecipients } from '../notifications/notification-recipients.rules';
import { NotificationsService } from '../notifications/notifications.service';
import { ITemporaryPassword, TemporaryPasswordService } from '../users/temporary-password.service';
import { UserCredentialsService } from '../users/user-credentials.service';
import { CHIEF_ACCOUNTANT, COMPANIES, DEPARTMENTS, ROLES } from './setup-blueprint';
import { TSetupData, parseSetupData, SetupError, TPersonKey } from './setup-data.schema';

export interface ISetupOutcome {
  isAlreadySetUp: boolean;
  failedEmails: string[];
}

export interface IResendInput {
  email: string;
  runBy: string;
}

export interface IResendOutcome {
  /** `false`: the new password is set but did not reach the mailbox, and exists nowhere else. */
  isMailed: boolean;
  failedNotices: number;
}

const TRANSACTION_TIMEOUT_MS = 60_000;

/** A slip in the blueprint must stop the setup with its name, not as a foreign key error. */
const need = <T>(value: T | undefined, what: string): T => {
  if (value === undefined) {
    throw new SetupError(`The setup has no ${what}`);
  }
  return value;
};

interface IIssuedPassword extends ITemporaryPassword {
  userId: string;
  email: string;
}

const created = (
  objectType: EAuditObjectType,
  objectId: string,
  companyId: string | null,
  after: Record<string, unknown>,
  module: EAuditModule = EAuditModule.Fin01,
): IAuditEntry => ({ action: EAuditAction.Create, objectType, objectId, companyId, module, after });

/**
 * The initial setup of FIN-01 QT-47: two companies, their departments, eight accounts with an
 * employee record each, their roles and the default permission matrix. Run once from the setup
 * script when Finny goes into use; a database that already has the root company is left alone.
 */
@Injectable()
export class InitialSetupService {
  private readonly logger = new Logger(InitialSetupService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditLog: AuditLogService,
    private readonly temporaryPasswords: TemporaryPasswordService,
    private readonly credentials: UserCredentialsService,
    private readonly notifications: NotificationsService,
  ) {}

  async run(input: unknown): Promise<ISetupOutcome> {
    const data = parseSetupData(input);
    if (await this.isSetUp()) {
      return { isAlreadySetUp: true, failedEmails: [] };
    }
    const keys = Object.keys(data.people) as TPersonKey[];
    // Hashed before the transaction: it is slow on purpose.
    const passwords = new Map(
      await Promise.all(
        keys.map(async (key) => [key, await this.temporaryPasswords.create()] as const),
      ),
    );
    let issued: IIssuedPassword[];
    try {
      // Everything or nothing: a setup that stops half way leaves no record and no audit line.
      issued = await this.prisma.$transaction((tx) => this.create(tx, data, passwords), {
        // About two hundred statements in a row: the default of five seconds is too tight for a
        // database that is not next door.
        timeout: TRANSACTION_TIMEOUT_MS,
        maxWait: TRANSACTION_TIMEOUT_MS,
      });
    } catch (error) {
      // The unique index on the root company refused a second setup running at the same moment.
      if (await this.isSetUp()) {
        return { isAlreadySetUp: true, failedEmails: [] };
      }
      if (isUniqueViolation(error)) {
        throw new SetupError(
          'An email, employee code or department code of the setup data is already in the database; nothing was saved',
        );
      }
      throw error;
    }
    // Only now that the accounts exist. A mail that fails is marked failed and not sent again:
    // the remedy is `resendTemporaryPassword`, or a new password from an administrator.
    const failedEmails: string[] = [];
    for (const mail of issued) {
      if (!(await this.mailPassword(mail))) {
        failedEmails.push(mail.email);
      }
    }
    return { isAlreadySetUp: false, failedEmails };
  }

  /**
   * FIN-01 QT-47.3 g to i: a new temporary password for an administrator who has never signed in
   * and whose first one ran out. Anyone who has signed in goes through the recovery command.
   */
  async resendTemporaryPassword({ email, runBy }: IResendInput): Promise<IResendOutcome> {
    const runner = runBy.trim();
    if (runner === '') {
      throw new SetupError('Give the full name of who runs this (--run-by)');
    }
    const user = await this.prisma.user.findUnique({
      where: { email: normalizeEmail(email) },
      select: {
        id: true,
        email: true,
        name: true,
        lastLoginAt: true,
        status: true,
        companyRoles: { select: { companyId: true, role: true } },
      },
    });
    if (!user?.companyRoles.some(({ role }) => role === CompanyRole.COMPANY_ADMIN)) {
      throw new SetupError('No administrator has this email');
    }
    if (user.lastLoginAt !== null || user.status !== UserStatus.ACTIVE) {
      throw new SetupError(
        'This administrator has signed in before, or is locked: use the recovery command (QT-48)',
      );
    }
    const password = await this.temporaryPasswords.create();
    const at = new Date();
    const noticeIds = await this.prisma.$transaction(async (tx) => {
      // Only while the account is still untouched: someone may sign in at this very moment.
      const replaced = await this.credentials.setFirstTemporaryPassword(tx, user.id, password);
      if (!replaced) {
        throw new SetupError('The account changed while this ran; nothing was done');
      }
      await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Setup, runner), {
        action: EAuditAction.Update,
        objectType: EAuditObjectType.User,
        objectId: user.id,
        module: EAuditModule.Fin01,
        companyId: null,
        relatedCompanyIds: [...new Set(user.companyRoles.map(({ companyId }) => companyId))],
        before: { tempPasswordUntil: replaced.previousValidUntil?.toISOString() ?? null },
        after: { tempPasswordUntil: password.validUntil.toISOString(), mustChangePassword: true },
      });
      const recipients = await this.findControlRecipients(tx, user.id, user.companyRoles);
      return Promise.all(
        recipients.map((recipientUserId) =>
          this.notifications.record(tx, {
            kind: ENotificationKind.TemporaryPasswordReissued,
            recipientUserId,
            payload: {
              actor: `Đội phát triển, người chạy lệnh ${runner},`,
              accountName: user.name,
              at: at.toISOString(),
            },
          }),
        ),
      );
    });
    const isMailed = await this.mailPassword({ ...password, userId: user.id, email: user.email });
    // Awaited, not dispatched: the script ends right after this, and with it any retry.
    const sent = await Promise.all(noticeIds.map((id) => this.notifications.deliver(id)));
    return { isMailed, failedNotices: sent.filter((isSent) => !isSent).length };
  }

  /** `false` instead of an error: one mailbox that fails must not stop the others. */
  private async mailPassword(mail: IIssuedPassword): Promise<boolean> {
    try {
      return await this.notifications.sendTemporaryPassword(mail);
    } catch (error) {
      // The mail may have gone out and only its record failed: say why, never the password.
      this.logger.error(
        `Temporary password of ${mail.email}: ${error instanceof Error ? error.message : 'failed'}`,
      );
      return false;
    }
  }

  private async isSetUp(): Promise<boolean> {
    return (await this.prisma.company.count({ where: { parentCompanyId: null } })) > 0;
  }

  private async findControlRecipients(
    tx: Prisma.TransactionClient,
    subjectId: string,
    roles: { companyId: string; role: CompanyRole }[],
  ): Promise<string[]> {
    const [directors, root] = await Promise.all([
      tx.userCompanyRole.findMany({
        where: { role: CompanyRole.CEO, user: { status: UserStatus.ACTIVE } },
        select: { companyId: true, userId: true },
      }),
      tx.company.findFirstOrThrow({ where: { parentCompanyId: null }, select: { id: true } }),
    ]);
    const directorsByCompany = new Map<string, string[]>();
    directors.forEach(({ companyId, userId }) => {
      directorsByCompany.set(companyId, [...(directorsByCompany.get(companyId) ?? []), userId]);
    });
    return chooseControlRecipients({
      subject: { id: subjectId, roles },
      directorsByCompany,
      rootCompanyId: root.id,
    });
  }

  private async create(
    tx: Prisma.TransactionClient,
    { people, departmentCodes }: TSetupData,
    passwords: ReadonlyMap<TPersonKey, ITemporaryPassword>,
  ): Promise<IIssuedPassword[]> {
    const entries: IAuditEntry[] = [];
    const userIds = new Map<TPersonKey, string>();
    const issued: IIssuedPassword[] = [];

    for (const key of Object.keys(people) as TPersonKey[]) {
      const person = people[key];
      const password = need(passwords.get(key), `password for ${key}`);
      const user = await tx.user.create({
        data: {
          email: person.email,
          name: person.fullName,
          passwordHash: password.passwordHash,
          mustChangePassword: true,
          tempPasswordUntil: password.validUntil,
        },
        select: { id: true, email: true, name: true },
      });
      userIds.set(key, user.id);
      issued.push({ ...password, userId: user.id, email: user.email });
      entries.push(created(EAuditObjectType.User, user.id, null, user));
    }
    const userIdOf = (key: TPersonKey): string => need(userIds.get(key), `account for ${key}`);

    const companyIds = new Map<string, string>();
    for (const company of COMPANIES) {
      const stored = await tx.company.create({
        data: {
          code: company.code,
          name: company.name,
          parentCompanyId: company.parent
            ? need(companyIds.get(company.parent), `company ${company.parent}`)
            : null,
          ownershipRatio: company.ownershipRatio,
          allowDualRoles: true,
          legalRepId: userIdOf(company.legalRep),
          chiefAccountantId: userIdOf(CHIEF_ACCOUNTANT),
        },
        select: {
          id: true,
          code: true,
          name: true,
          parentCompanyId: true,
          ownershipRatio: true,
          allowDualRoles: true,
          legalRepId: true,
          chiefAccountantId: true,
          status: true,
        },
      });
      companyIds.set(company.key, stored.id);
      entries.push(
        created(EAuditObjectType.Company, stored.id, stored.id, {
          ...stored,
          ownershipRatio: stored.ownershipRatio?.toString() ?? null,
        }),
      );
    }

    for (const department of DEPARTMENTS) {
      const companyId = need(companyIds.get(department.company), `company ${department.company}`);
      const codes: Record<string, string> = departmentCodes[department.company];
      const stored = await tx.department.create({
        data: {
          companyId,
          code: need(codes[department.codeKey], `code for department ${department.name}`),
          name: department.name,
        },
        select: { id: true, code: true, name: true },
      });
      for (const member of department.members) {
        const person = people[member];
        const employee = await tx.employee.create({
          data: {
            companyId,
            departmentId: stored.id,
            userId: userIdOf(member),
            code: person.employeeCode,
            fullName: person.fullName,
            hireDate: new Date(person.hireDate),
          },
          select: { id: true, code: true, fullName: true, userId: true, departmentId: true },
        });
        entries.push(
          created(
            EAuditObjectType.Employee,
            employee.id,
            companyId,
            { ...employee, hireDate: person.hireDate },
            EAuditModule.Fin01Hr,
          ),
        );
      }
      // The head must have an employee record in the company, so it is set after the records.
      const headUserId = department.head ? userIdOf(department.head) : null;
      if (headUserId) {
        await tx.department.update({ where: { id: stored.id }, data: { headUserId } });
      }
      entries.push(
        created(
          EAuditObjectType.Department,
          stored.id,
          companyId,
          { ...stored, headUserId },
          EAuditModule.Fin01Hr,
        ),
      );
    }

    for (const key of Object.keys(ROLES) as TPersonKey[]) {
      for (const company of COMPANIES) {
        const companyId = need(companyIds.get(company.key), `company ${company.key}`);
        for (const role of ROLES[key][company.key]) {
          const userId = userIdOf(key);
          await tx.userCompanyRole.create({ data: { userId, companyId, role } });
          entries.push(
            created(EAuditObjectType.UserCompanyRole, `${userId}:${companyId}:${role}`, companyId, {
              userId,
              companyId,
              role,
            }),
          );
        }
      }
    }

    for (const role of Object.values(ECompanyRole)) {
      const byModule = DEFAULT_ROLE_PERMISSIONS[role];
      for (const module of Object.keys(byModule) as EAuditModule[]) {
        const actions: readonly EPermissionAction[] = byModule[module] ?? [];
        for (const action of actions) {
          const permissionCode = composePermissionCode(module, action);
          await tx.rolePermission.create({ data: { role, permissionCode } });
          entries.push(
            created(EAuditObjectType.RolePermission, `${role}:${permissionCode}`, null, {
              role,
              permissionCode,
            }),
          );
        }
      }
    }

    await this.auditLog.record(tx, composeSystemAuditContext(EAuditSource.Setup), entries);
    return issued;
  }
}
