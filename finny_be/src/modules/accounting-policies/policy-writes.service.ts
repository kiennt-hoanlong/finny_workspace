import {
  composePermissionCode,
  EAccountingPolicyKey,
  EApiErrorCode,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EPermissionAction,
  findPolicyDefinition,
  IAccountingPolicyYear,
  IApplyPolicyYearInput,
  isPolicyValueAtLaw,
  IUpdatePolicyChoiceInput,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { TReadBooks, writeBehindRowLock } from '../../database/row-lock';
import { PermissionsService } from '../access-control/permissions.service';
import { StaleRecordService } from '../access-control/stale-record.service';
import { RegulationReadsService } from '../accounting-regulations/regulation-reads.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { LedgerCatalogService } from '../journal/ledger-catalog.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { IApplyPlan, planApply, regulationMissing, toStoredChoice } from './policy-apply.rules';
import { IPolicyYearRow, PolicyReadsService } from './policy-reads.service';
import { findApplyRefusal, findChoiceErrors, IStoredChoice } from './policy.rules';

type TClient = Prisma.TransactionClient;

const CHANGE_POLICY = composePermissionCode(EAuditModule.Fin02, EPermissionAction.ChangePolicy);

const refuse = (status: HttpStatus, code: EApiErrorCode, message: string): AppException =>
  new AppException(status, code, message);

const entry = (
  year: IPolicyYearRow,
  before: Record<string, unknown> | null,
  after: Record<string, unknown>,
): IAuditEntry => ({
  action: EAuditAction.ChangePolicy,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.AccountingPolicy,
  objectId: year.id,
  companyId: year.companyId,
  before,
  after,
});

/**
 * "Áp dụng cho năm" and "Sửa" of a policy choice (UC 4.7 Lựa chọn bước 3 đến 5). Every change is
 * logged as "Đổi chính sách" for the exception report (QT-85); a value off the law also tells the
 * CEO (Bảng 3.1 dòng 24).
 */
@Injectable()
export class PolicyWritesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: PolicyReadsService,
    private readonly regulations: RegulationReadsService,
    private readonly auditLog: AuditLogService,
    private readonly recipients: ControlRecipientsService,
    private readonly notifications: NotificationsService,
    private readonly permissions: PermissionsService,
    private readonly ledgerCatalog: LedgerCatalogService,
    private readonly staleRecords: StaleRecordService,
  ) {}

  /**
   * Lựa chọn bước 3: saves the values on the screen, those suggested where none is sent, all of
   * them or none; the unique index keeps one of two parallel clicks. Entries already posted do not
   * stand in the way: they lock the choices from here on.
   */
  async apply(
    user: IAuthUser,
    fiscalYearId: string,
    input: IApplyPolicyYearInput,
    context: IAuditContext,
  ): Promise<IAccountingPolicyYear> {
    const companyId = workingCompanyOf(user);
    const sent = input.choices ?? [];
    let noticeIds: string[];
    try {
      noticeIds = await this.prisma.serializable(async (tx) => {
        const year = await this.reads.findYearRow(tx, companyId, fiscalYearId);
        if ((await tx.accountingPolicyChoice.count({ where: { fiscalYearId } })) > 0) {
          throw this.alreadyApplied();
        }
        const suggested = await this.reads.findSuggested(tx, year);
        const refusal = sent.length === 0 ? findApplyRefusal(suggested) : null;
        if (refusal) {
          throw refuse(HttpStatus.BAD_REQUEST, refusal, 'A value off the law has no regulation');
        }
        const plan = planApply(suggested, sent);
        await this.assertApplicable(tx, companyId, plan);
        const { choices, changed } = plan;
        await tx.accountingPolicyChoice.createMany({
          data: choices.map((choice) => ({
            fiscalYearId,
            policyKey: choice.key,
            value: choice.value,
            legalBasis: choice.legalBasis,
            regulationId: choice.regulationId,
            reason: choice.reason,
          })),
        });
        const told: string[] = [];
        for (const { after } of changed) {
          told.push(...(await this.tellIfOffLaw(tx, user.id, year, after)));
        }
        await this.auditLog.record(tx, context, [
          entry(year, null, { applied: Object.fromEntries(choices.map((c) => [c.key, c.value])) }),
          ...changed.map(({ before, after }) => entry(year, { ...before }, { ...after })),
        ]);
        return told;
      });
    } catch (error) {
      throw isUniqueViolation(error) ? this.alreadyApplied() : error;
    }
    this.notifications.dispatchAll(noticeIds);
    return this.reads.findYear(companyId, fiscalYearId);
  }

  /**
   * Lựa chọn bước 4, 5: checks 5a, 5c, 5e, then saves one choice of an applied year. A posting
   * holds its period FOR SHARE, so the periods of the year are held here before 5b is read: the
   * entry under way is waited for and seen, the next one waits until the choice is saved. Whoever
   * saves the choice first keeps it: a save made from an older reading changes nothing (2.3 dòng 6).
   */
  async update(
    user: IAuthUser,
    fiscalYearId: string,
    key: EAccountingPolicyKey,
    { expectedUpdatedAt, ...input }: IUpdatePolicyChoiceInput,
    context: IAuditContext,
  ): Promise<IAccountingPolicyYear> {
    const companyId = workingCompanyOf(user);
    if (findPolicyDefinition(key).isFixed) {
      throw refuse(HttpStatus.CONFLICT, EApiErrorCode.PolicyFixed, 'This choice never changes');
    }
    const errors = findChoiceErrors(key, input);
    if (errors.length > 0) {
      throw fieldsRejected(errors);
    }
    const next = toStoredChoice(key, input);
    const noticeIds = await writeBehindRowLock(this.prisma, async (tx, readBooks) => {
      const year = await this.reads.findYearRow(tx, companyId, fiscalYearId);
      if (
        next.regulationId &&
        !(await this.regulations.isOfCompany(tx, next.regulationId, companyId))
      ) {
        throw fieldsRejected([fieldError('regulationId', EApiErrorCode.PolicyRegulationRequired)]);
      }
      const current = await this.reads.findStoredChoice(tx, fiscalYearId, key);
      if (!current) {
        throw refuse(
          HttpStatus.CONFLICT,
          EApiErrorCode.PolicyYearNotApplied,
          'Apply the year first',
        );
      }
      await this.assertNotLocked(tx, readBooks, year);
      const { count } = await tx.accountingPolicyChoice.updateMany({
        where: { fiscalYearId, policyKey: key, updatedAt: new Date(expectedUpdatedAt) },
        data: {
          value: next.value,
          legalBasis: next.legalBasis,
          regulationId: next.regulationId,
          reason: next.reason,
        },
      });
      if (count === 0) {
        throw await this.composeStaleRefusal(tx, year, key, context);
      }
      await this.auditLog.record(tx, context, entry(year, { ...current }, { ...next }));
      return this.tellIfOffLaw(tx, user.id, year, next);
    });
    this.notifications.dispatchAll(noticeIds);
    return this.reads.findYear(companyId, fiscalYearId);
  }

  /** What is wrong with the values sent, all at once; nothing is saved while one is. */
  private async assertApplicable(
    tx: TClient,
    companyId: string,
    { choices, errors, isFixedChanged }: IApplyPlan,
  ): Promise<void> {
    if (isFixedChanged) {
      throw refuse(HttpStatus.CONFLICT, EApiErrorCode.PolicyFixed, 'This choice never changes');
    }
    const refused = [...errors];
    for (const { key, regulationId } of choices) {
      if (regulationId && !(await this.regulations.isOfCompany(tx, regulationId, companyId))) {
        refused.push(regulationMissing(key));
      }
    }
    if (refused.length > 0) {
      throw fieldsRejected(refused);
    }
  }

  /** 5b (QT-36 a). */
  private async assertNotLocked(
    tx: TClient,
    readBooks: TReadBooks,
    year: IPolicyYearRow,
  ): Promise<void> {
    const periods = await this.ledgerCatalog.readYearPeriods(tx, year.companyId, year.id);
    await this.ledgerCatalog.lockPeriodsForChange(
      tx,
      year.companyId,
      periods.map(({ id }) => id),
    );
    if (await readBooks((books) => this.reads.hasPostedEntry(books, year))) {
      throw new AppException(
        HttpStatus.CONFLICT,
        EApiErrorCode.PolicyYearLocked,
        'The year has a posted entry: its choices no longer change',
        { mentions: [String(year.year), String(year.year + 1)] },
      );
    }
  }

  /**
   * MSG-CHUNG-02, 03. The log keeps the choices of a year under the year: the line of this one, or
   * the "Áp dụng cho năm" that first saved it.
   */
  private async composeStaleRefusal(
    tx: TClient,
    { id, companyId, year }: IPolicyYearRow,
    key: EAccountingPolicyKey,
    context: IAuditContext,
  ): Promise<AppException> {
    const { updatedAt } = await tx.accountingPolicyChoice.findUniqueOrThrow({
      where: { fiscalYearId_policyKey: { fiscalYearId: id, policyKey: key } },
      select: { updatedAt: true },
    });
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      {
        objectType: EAuditObjectType.AccountingPolicy,
        objectId: id,
        companyId,
        actions: [EAuditAction.ChangePolicy],
        match: {
          OR: [{ after: { path: ['key'], equals: key } }, { before: { equals: Prisma.DbNull } }],
        },
      },
      updatedAt,
      context,
    );
    return new AppException(
      HttpStatus.CONFLICT,
      isOwn ? EApiErrorCode.PolicyChoiceChangedByYou : EApiErrorCode.PolicyChoiceChanged,
      'The choice was saved after it was read; nothing was saved',
      { mentions: [key, String(year), ...mentions] },
    );
  }

  /** Bảng 3.1 dòng 24: a value off the law is told to the CEO. Answers the notices to send. */
  private async tellIfOffLaw(
    tx: TClient,
    actorId: string,
    { companyId, year, company }: IPolicyYearRow,
    { key, value }: IStoredChoice,
  ): Promise<string[]> {
    if (isPolicyValueAtLaw(key, value)) {
      return [];
    }
    return this.notifications.recordForAll(
      tx,
      await this.recipients.findForCatalogueChange(tx, companyId, actorId),
      {
        kind: ENotificationKind.PolicyChangedControl,
        payload: {
          actor: await this.permissions.composeActorLabel(tx, actorId, companyId, CHANGE_POLICY),
          at: new Date().toISOString(),
          policyKey: key,
          year,
          companyName: company.name,
        },
      },
    );
  }

  private alreadyApplied(): AppException {
    return refuse(HttpStatus.CONFLICT, EApiErrorCode.PolicyYearAlreadyApplied, 'Applied already');
  }
}
