import {
  EApiErrorCode,
  EAuditAction,
  EEmployeeStatus,
  EEmployeeWarning,
  IApiFieldError,
  IEmployeeDetail,
  IMMEDIATE_NOTICE_ROLES,
  IRehireRecorded,
  IResignationRecorded,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PiiCipherService } from '../../common/crypto/pii-cipher.service';
import { PiiHashService } from '../../common/crypto/pii-hash.service';
import { fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { calendarDateOf } from '../../common/rules/calendar';
import { displayCompanyName } from '../../common/rules/company-name';
import { isForeignKeyViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { RecordVersionsService, TWriteVerdict } from '../access-control/record-versions.service';
import { AuditLogService } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { RecordResignationDto } from './dto/record-resignation.dto';
import { RehireDto } from './dto/rehire.dto';
import { EmployeeAccessService, workingCompanyOf } from './employee-access.service';
import { EmployeeReadsService } from './employee-reads.service';
import {
  composeEmployeeEntry,
  composeEmployeeRecord,
  storeIdentityNumber,
  toDateColumn,
} from './employee-store';
import { employeeRefusal } from './employee.errors';
import {
  checkDeletion,
  checkRehire,
  checkResignation,
  IEmployeeWarningAsked,
  isLifecycleActionAllowed,
  listResignationReminders,
  TLifecycleAction,
} from './employee.rules';
import { toCalendarDate } from './employee.view';
import { findOwnerIds } from './payroll/payroll-request-store';
import { composeClearedMark } from './prior-leaver.rules';
import { findResignationImpact } from './resignation-impact';

/** The columns pointing at a record that a concurrent write may fill while it is deleted. */
const REFERENCES = ['employeeId', 'payrollEmployeeId', 'managerId'] as const;

const RECORD_SELECT = {
  id: true,
  companyId: true,
  code: true,
  fullName: true,
  status: true,
  userId: true,
  citizenIdHash: true,
  hireDate: true,
  resignationDate: true,
  rehireDate: true,
  personalDataErasedAt: true,
  bankAccountNo: true,
  isPriorLeaver: true,
  updatedAt: true,
  user: { select: { name: true } },
  company: { select: { name: true, shortName: true } },
} as const satisfies Prisma.EmployeeSelect;

type TRecord = Prisma.EmployeeGetPayload<{ select: typeof RECORD_SELECT }>;

/** What a step leaves on the record, by the names its audit line logs them under. */
type TStepField = 'status' | 'resignationDate' | 'rehireDate' | 'hireDate';

type TStepValues = Partial<Record<TStepField, string | null>>;

const readSteps = (record: TRecord): Record<TStepField, string | null> => ({
  status: record.status,
  resignationDate: toCalendarDate(record.resignationDate),
  rehireDate: toCalendarDate(record.rehireDate),
  hireDate: toCalendarDate(record.hireDate),
});

interface IStep {
  action: TLifecycleAction;
  /** The record once the step is done. */
  result: TStepValues;
  /** What the line of that step logged, which tells it from the other lines of the record. */
  logged: TStepValues & { resignationMistaken?: 'true' };
  /** The number a record whose numbers were erased gets back on its return. */
  citizenId?: string | null;
}

/** The lines of the steps, and of the 00:00 job: an edit of the record logs none of these. */
const STEP_LINES = {
  OR: ['status', 'resignationDate', 'rehireDate'].map((field) => ({
    after: { path: [field], not: Prisma.DbNull },
  })),
} satisfies Prisma.AuditLogWhereInput;

/** What "Làm việc lại" leaves: working from today or a past day on, or a return date to come. */
const composeReturn = (
  { date, isResignationMistaken }: Pick<RehireDto, 'date' | 'isResignationMistaken'>,
  today: string,
): Pick<IStep, 'result' | 'logged'> => {
  const { Active, Resigned } = EEmployeeStatus;
  if (isResignationMistaken) {
    return {
      result: { status: Active, resignationDate: null },
      logged: { status: Active, resignationMistaken: 'true' },
    };
  }
  const isImmediate = date !== null && date <= today;
  const result = isImmediate
    ? { status: Active, hireDate: date, rehireDate: null }
    : { status: Resigned, rehireDate: date };
  return { result, logged: result };
};

/**
 * The life of a record (FIN-01 UC 4.8, sequence diagrams 10 and 17): the last working day recorded,
 * changed or cancelled while the record still works; a return to work, its change or cancellation,
 * or a resignation date marked as a mistake; deleting a record created by mistake. The 00:00 job
 * does the rest (QT-43.6). None of these needs the citizen id (QT-21 e), but a record whose numbers
 * were erased gets it back on its return (QT-21b f).
 */
@Injectable()
export class EmployeeLifecycleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: PiiCipherService,
    private readonly hasher: PiiHashService,
    private readonly auditLog: AuditLogService,
    private readonly notifications: NotificationsService,
    private readonly controlRecipients: ControlRecipientsService,
    private readonly reads: EmployeeReadsService,
    private readonly access: EmployeeAccessService,
    private readonly versions: RecordVersionsService,
  ) {}

  /**
   * Steps 1 to 4 of the resignation flow: N1a and 5k refuse; N1c, step 2 and step 3 ask first.
   * The record keeps working until 00:00 after the day. The linked user always hears of it; the
   * director hears when the record is of a key role or of the caller (QT-23.1a).
   */
  async recordResignation(
    user: IAuthUser,
    id: string,
    dto: RecordResignationDto,
    audit: IAuditContext,
    action: 'recordResignation' | 'changeResignation' = 'recordResignation',
  ): Promise<IResignationRecorded> {
    const companyId = workingCompanyOf(user);
    await this.access.assertWritable(companyId, id, audit, `/employees/${id}`);
    const today = calendarDateOf(new Date());
    const { noticeIds, headOf } = await this.prisma.serializable(async (tx) => {
      const record = await this.findRecord(tx, companyId, id, audit);
      const impact = await findResignationImpact(tx, record);
      const verdict = await this.assertStep(tx, record, dto.updatedAt, audit, {
        action,
        result: { status: EEmployeeStatus.Active, resignationDate: dto.date },
        logged: { resignationDate: dto.date },
      });
      if (verdict === 'repeat') {
        return { noticeIds: [], headOf: impact.headedDepartments };
      }
      const check = checkResignation({
        code: record.code,
        hireDate: toCalendarDate(record.hireDate),
        linkedUserName: record.user?.name ?? null,
        date: dto.date,
        today,
        reminders: listResignationReminders(impact),
        acknowledged: dto.acknowledged,
      });
      this.assertAccepted(check);
      const before = toCalendarDate(record.resignationDate);
      if (before === dto.date) {
        return { noticeIds: [], headOf: [] };
      }
      await tx.employee.update({
        where: { id },
        data: { resignationDate: toDateColumn(dto.date) },
      });
      const noticeIds = [
        ...(await this.recordResignationMail(tx, record, dto.date, false)),
        ...(await this.recordResignationControl(tx, user, record, dto.date)),
        ...(impact.hasAdvance ? await this.recordAdvanceNotice(tx, record, dto.date) : []),
      ];
      await this.auditLog.record(
        tx,
        audit,
        composeEmployeeEntry(EAuditAction.Update, id, companyId, {
          before: { resignationDate: before },
          after: { resignationDate: dto.date },
        }),
      );
      return { noticeIds, headOf: impact.headedDepartments };
    });
    this.notifications.dispatchAll(noticeIds);
    return { employee: await this.reads.findOne(user, id), headOf };
  }

  /** Step 4: the date goes while the record still works (QT-43.5); the linked user hears. */
  async cancelResignation(
    user: IAuthUser,
    id: string,
    updatedAt: string | undefined,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    await this.access.assertWritable(companyId, id, audit, `/employees/${id}`);
    const noticeIds = await this.prisma.serializable(async (tx) => {
      const record = await this.findRecord(tx, companyId, id, audit);
      const verdict = await this.assertStep(tx, record, updatedAt, audit, {
        action: 'changeResignation',
        result: { status: EEmployeeStatus.Active, resignationDate: null },
        logged: { resignationDate: null },
      });
      if (verdict === 'repeat') {
        return [];
      }
      const date = toCalendarDate(record.resignationDate) ?? '';
      await tx.employee.update({ where: { id }, data: { resignationDate: null } });
      const noticeIds = await this.recordResignationMail(tx, record, date, true);
      await this.auditLog.record(
        tx,
        audit,
        composeEmployeeEntry(EAuditAction.Update, id, companyId, {
          before: { resignationDate: date },
          after: { resignationDate: null },
        }),
      );
      return noticeIds;
    });
    this.notifications.dispatchAll(noticeIds);
    return this.reads.findOne(user, id);
  }

  /**
   * "Làm việc lại", "Sửa ngày làm việc lại" and "Sửa ngày nghỉ ghi nhầm" (QT-23.4, QT-23.4a): a day
   * that is today or past, or a mistaken resignation, brings the record back at once, asked
   * first; the account stays locked until an administrator opens it.
   */
  async rehire(
    user: IAuthUser,
    id: string,
    dto: RehireDto,
    audit: IAuditContext,
    action: 'rehire' | 'changeRehire' = 'rehire',
  ): Promise<IRehireRecorded> {
    const companyId = workingCompanyOf(user);
    await this.access.assertWritable(companyId, id, audit, `/employees/${id}`);
    const today = calendarDateOf(new Date());
    const told = await this.prisma.serializable(async (tx) => {
      const record = await this.findRecord(tx, companyId, id, audit);
      const verdict = await this.assertStep(tx, record, dto.updatedAt, audit, {
        action,
        ...composeReturn(dto, today),
        citizenId: dto.citizenId,
      });
      if (verdict === 'repeat') {
        const { isAdministratorTold } = dto.isResignationMistaken
          ? await this.findMistakenRecipients(tx, record)
          : { isAdministratorTold: false };
        return { noticeIds: [], isAdministratorTold };
      }
      const resignationDate = toCalendarDate(record.resignationDate);
      // A mistaken date is marked by "Sửa ngày nghỉ ghi nhầm", never by changing a return date.
      if (resignationDate === null || (action === 'changeRehire' && dto.isResignationMistaken)) {
        throw employeeRefusal.stateChanged();
      }
      const isErased = record.personalDataErasedAt !== null;
      const check = checkRehire({
        code: record.code,
        resignationDate,
        isErased,
        date: dto.date,
        isResignationMistaken: dto.isResignationMistaken,
        citizenId: dto.citizenId,
        today,
        acknowledged: dto.acknowledged,
      });
      this.assertAccepted(check);
      const restored =
        isErased && dto.citizenId
          ? {
              ...storeIdentityNumber('citizenId', dto.citizenId, this.cipher, this.hasher),
              personalDataErasedAt: null,
            }
          : {};
      const back = {
        status: EEmployeeStatus.Active,
        resignationDate: null,
        rehireDate: null,
        resignationProcessedAt: null,
        isPriorLeaver: false,
      };
      const data: Prisma.EmployeeUpdateInput = dto.isResignationMistaken
        ? { ...back, ...restored }
        : check.isImmediate
          ? { ...back, hireDate: toDateColumn(dto.date), ...restored }
          : { rehireDate: toDateColumn(dto.date), ...restored };
      const clearedMark = composeClearedMark(check.isImmediate && record.isPriorLeaver);
      await tx.employee.update({ where: { id }, data });
      await this.auditLog.record(
        tx,
        audit,
        composeEmployeeEntry(EAuditAction.Update, id, companyId, {
          before: {
            status: record.status,
            resignationDate,
            rehireDate: toCalendarDate(record.rehireDate),
            hireDate: toCalendarDate(record.hireDate),
            ...clearedMark.before,
          },
          after: {
            status: check.isImmediate ? EEmployeeStatus.Active : record.status,
            resignationDate: check.isImmediate ? null : resignationDate,
            rehireDate: check.isImmediate ? null : dto.date,
            hireDate:
              check.isImmediate && !dto.isResignationMistaken
                ? dto.date
                : toCalendarDate(record.hireDate),
            ...clearedMark.after,
            ...(dto.isResignationMistaken ? { resignationMistaken: 'true' } : {}),
            ...(isErased && dto.citizenId ? { citizenId: dto.citizenId } : {}),
          },
        }),
      );
      return dto.isResignationMistaken
        ? this.recordMistakenNotice(tx, record, resignationDate)
        : { noticeIds: [], isAdministratorTold: false };
    });
    this.notifications.dispatchAll(told.noticeIds);
    return {
      ...(await this.reads.findOne(user, id)),
      isAdministratorTold: told.isAdministratorTold,
    };
  }

  /** "Hủy làm việc lại" (QT-23.4 c): the return date goes, the record stays resigned. */
  async cancelRehire(
    user: IAuthUser,
    id: string,
    updatedAt: string | undefined,
    audit: IAuditContext,
  ): Promise<IEmployeeDetail> {
    const companyId = workingCompanyOf(user);
    await this.access.assertWritable(companyId, id, audit, `/employees/${id}`);
    await this.prisma.serializable(async (tx) => {
      const record = await this.findRecord(tx, companyId, id, audit);
      const verdict = await this.assertStep(tx, record, updatedAt, audit, {
        action: 'changeRehire',
        result: { status: EEmployeeStatus.Resigned, rehireDate: null },
        logged: { rehireDate: null },
      });
      if (verdict === 'repeat') {
        return;
      }
      const date = toCalendarDate(record.rehireDate) ?? '';
      await tx.employee.update({ where: { id }, data: { rehireDate: null } });
      await this.auditLog.record(
        tx,
        audit,
        composeEmployeeEntry(EAuditAction.Update, id, companyId, {
          before: { rehireDate: date },
          after: { rehireDate: null },
        }),
      );
    });
    return this.reads.findOne(user, id);
  }

  /**
   * The delete flow (QT-23.2): every reason it cannot go at once (X1a to X1f); otherwise the
   * question of X1 first, then the delete. Pressed twice by one person, it is done once.
   */
  async remove(
    user: IAuthUser,
    id: string,
    acknowledged: readonly string[],
    audit: IAuditContext,
  ): Promise<void> {
    const companyId = workingCompanyOf(user);
    if (await this.access.isRemovedByCaller(this.prisma, companyId, id, audit)) {
      return;
    }
    await this.access.assertWritable(companyId, id, audit, `/employees/${id}`);
    try {
      await this.deleteRecord(companyId, id, acknowledged, audit);
    } catch (error) {
      // An entry, a request or a manager link written at the same moment makes the delete fail on
      // its foreign key. Read again: the checks now see it and refuse with X1a to X1e.
      if (!REFERENCES.some((field) => isForeignKeyViolation(error, field))) {
        throw error;
      }
      await this.deleteRecord(companyId, id, acknowledged, audit);
    }
  }

  private async deleteRecord(
    companyId: string,
    id: string,
    acknowledged: readonly string[],
    audit: IAuditContext,
  ): Promise<void> {
    await this.prisma.serializable(async (tx) => {
      if (await this.access.isRemovedByCaller(tx, companyId, id, audit)) {
        return;
      }
      const record = await this.findRecord(tx, companyId, id, audit);
      const [hasEntries, requests, managed, headed] = await Promise.all([
        this.hasEntries(tx, companyId, id),
        tx.payrollAccountRequest.count({ where: { employeeId: id } }),
        tx.employee.findMany({
          where: { managerId: id },
          orderBy: { code: 'asc' },
          select: { code: true },
        }),
        this.findHeadedNames(tx, record),
      ]);
      const errors = checkDeletion({
        hasEntries,
        hasPayrollAccount: record.bankAccountNo !== null,
        hasPayrollRequests: requests > 0,
        managedCodes: managed.map(({ code }) => code),
        headedDepartments: headed,
        isLinked: record.userId !== null,
      });
      if (errors.length > 0) {
        throw fieldsRejected(errors);
      }
      if (!acknowledged.includes(EEmployeeWarning.DeleteIrreversible)) {
        throw employeeRefusal.warning(EApiErrorCode.EmployeeDeleteIrreversible, [
          record.code,
          record.fullName,
          displayCompanyName(record.company),
        ]);
      }
      await tx.employee.delete({ where: { id } });
      await this.auditLog.record(
        tx,
        audit,
        composeEmployeeEntry(EAuditAction.Delete, id, companyId, {
          before: { code: record.code, fullName: record.fullName },
        }),
      );
    });
  }

  /** Every rule broken is told at once; then a question not accepted yet stops the save. */
  private assertAccepted({
    errors,
    warning,
  }: {
    errors: IApiFieldError[];
    warning: IEmployeeWarningAsked | null;
  }): void {
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    if (warning) {
      throw employeeRefusal.warning(warning.code, warning.mentions, warning.details);
    }
  }

  /**
   * X1a: whether the books name the record, by the relations of the record itself. Every one of them
   * has a foreign key that refuses the delete.
   */
  private async hasEntries(
    tx: Prisma.TransactionClient,
    companyId: string,
    id: string,
  ): Promise<boolean> {
    const first = { where: { companyId }, take: 1, select: { id: true } } as const;
    const uses = await tx.employee.findUniqueOrThrow({
      where: { id },
      select: {
        journalEntryLines: first,
        payrollJournalEntries: first,
        accountPartyBalances: first,
        balanceDiscrepancies: first,
      },
    });
    return Object.values(uses).some((rows) => rows.length > 0);
  }

  /** The departments of the company the linked person heads. */
  private async findHeadedNames(
    tx: Prisma.TransactionClient,
    { companyId, userId }: Pick<TRecord, 'companyId' | 'userId'>,
  ): Promise<string[]> {
    if (userId === null) {
      return [];
    }
    const departments = await tx.department.findMany({
      where: { companyId, headUserId: userId },
      orderBy: { code: 'asc' },
      select: { name: true },
    });
    return departments.map(({ name }) => name);
  }

  /**
   * A step taken on the reading `expectedUpdatedAt` (FIN-01 mục 6 dòng 7, 12). When the record
   * already is as the step leaves it, whoever did it gets the success again and anyone else hears it
   * is done; any other change since is refused by who made it. A page loaded before it sent its
   * reading is only held to the state of the record.
   */
  private async assertStep(
    tx: Prisma.TransactionClient,
    record: TRecord,
    expectedUpdatedAt: string | undefined,
    audit: IAuditContext,
    step: IStep,
  ): Promise<TWriteVerdict> {
    const isFresh =
      expectedUpdatedAt === undefined ||
      record.updatedAt.getTime() === Date.parse(expectedUpdatedAt);
    if (isFresh) {
      this.assertAllowed(step.action, record);
      return 'write';
    }
    const now = readSteps(record);
    const versioned = composeEmployeeRecord(record);
    const settleStale = (): Promise<'repeat'> =>
      this.versions.settleStale(tx, versioned, audit, false);
    const isDone =
      Object.entries(step.result).every(([field, value]) => now[field as TStepField] === value) &&
      (!step.citizenId || this.hasher.hashOrNull(step.citizenId) === record.citizenIdHash);
    if (!isDone) {
      return settleStale();
    }
    return this.versions.settleDone(tx, { ...versioned, actions: [EAuditAction.Update] }, audit, {
      match: STEP_LINES,
      alreadyDone: employeeRefusal.stateChanged,
      unless: {
        isIt: (after) =>
          Object.entries(step.logged).every(([field, value]) => after[field] === value),
        otherwise: settleStale,
      },
    });
  }

  /** R29 to R32: the step fits the record's state now, or nothing changes. */
  private assertAllowed(action: TLifecycleAction, record: TRecord): void {
    const isAllowed = isLifecycleActionAllowed(action, {
      status: record.status,
      resignationDate: toCalendarDate(record.resignationDate),
      rehireDate: toCalendarDate(record.rehireDate),
    });
    if (!isAllowed) {
      throw employeeRefusal.stateChanged();
    }
  }

  private async findRecord(
    tx: Prisma.TransactionClient,
    companyId: string,
    id: string,
    audit: IAuditContext,
  ): Promise<TRecord> {
    const record = await tx.employee.findFirst({ where: { id, companyId }, select: RECORD_SELECT });
    return record ?? this.access.refuseMissing(tx, companyId, id, audit);
  }

  /** QT-23.1a b: the linked user hears of every recording, change and cancellation. */
  private async recordResignationMail(
    tx: Prisma.TransactionClient,
    record: TRecord,
    lastDay: string,
    isCancelled: boolean,
  ): Promise<string[]> {
    if (record.userId === null) {
      return [];
    }
    return [
      await this.notifications.record(tx, {
        kind: ENotificationKind.ResignationRecorded,
        recipientUserId: record.userId,
        payload: {
          isCancelled,
          employeeCode: record.code,
          companyName: displayCompanyName(record.company),
          lastDay,
          at: new Date().toISOString(),
        },
      }),
    ];
  }

  /** QT-23.3 c, Bảng 3.3c: the accountants recover the advance before the last pay. No amount. */
  private async recordAdvanceNotice(
    tx: Prisma.TransactionClient,
    record: TRecord,
    lastDay: string,
  ): Promise<string[]> {
    const recipients = await this.controlRecipients.findAccountants(
      tx,
      record.companyId,
      record.userId,
    );
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.LeaverAdvance,
      payload: { employeeCode: record.code, employeeName: record.fullName, lastDay },
    });
  }

  /**
   * QT-23.4a d, Bảng 3.3c: the administrators unlock the account and give its roles back. Someone
   * told in their place (QT-46.7) does not count as an administrator told.
   */
  private async recordMistakenNotice(
    tx: Prisma.TransactionClient,
    record: TRecord,
    lastDay: string,
  ): Promise<{ noticeIds: string[]; isAdministratorTold: boolean }> {
    const { recipientIds, isAdministratorTold } = await this.findMistakenRecipients(tx, record);
    const noticeIds = await this.notifications.recordForAll(tx, recipientIds, {
      kind: ENotificationKind.ResignationMistaken,
      payload: { employeeName: record.fullName, lastDay },
    });
    return { noticeIds, isAdministratorTold };
  }

  /** Nobody for a record linked to no account. */
  private async findMistakenRecipients(
    tx: Prisma.TransactionClient,
    { companyId, userId }: Pick<TRecord, 'companyId' | 'userId'>,
  ): Promise<{ recipientIds: string[]; isAdministratorTold: boolean }> {
    if (userId === null) {
      return { recipientIds: [], isAdministratorTold: false };
    }
    const { recipientIds, isInPlace } = await this.controlRecipients.findUnlockers(
      tx,
      companyId,
      userId,
    );
    return { recipientIds, isAdministratorTold: recipientIds.length > 0 && !isInPlace };
  }

  /**
   * QT-23.1a a: the director of the company hears when the linked person holds one of the seven
   * roles, or when the record is the caller's own (QT-44.4). Never the person it is about.
   */
  private async recordResignationControl(
    tx: Prisma.TransactionClient,
    caller: IAuthUser,
    record: TRecord,
    lastDay: string,
  ): Promise<string[]> {
    const [keyRoles, ownerIds] = await Promise.all([
      record.userId
        ? tx.userCompanyRole.count({
            where: { userId: record.userId, role: { in: [...IMMEDIATE_NOTICE_ROLES] } },
          })
        : Promise.resolve(0),
      findOwnerIds(tx, record),
    ]);
    if (keyRoles === 0 && !ownerIds.includes(caller.id)) {
      return [];
    }
    const [recipients, actor] = await Promise.all([
      this.controlRecipients.findForCompanyChange(
        tx,
        record.companyId,
        record.userId ? [record.userId] : [],
      ),
      tx.user.findUniqueOrThrow({ where: { id: caller.id }, select: { name: true } }),
    ]);
    return this.notifications.recordForAll(tx, recipients, {
      kind: ENotificationKind.ResignationControl,
      payload: {
        actor: actor.name,
        employeeCode: record.code,
        employeeName: record.fullName,
        companyName: displayCompanyName(record.company),
        lastDay,
        at: new Date().toISOString(),
      },
    });
  }
}
