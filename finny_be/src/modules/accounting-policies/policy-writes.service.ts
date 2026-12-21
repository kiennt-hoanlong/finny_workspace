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
  isPolicyValueAtLaw,
  IUpdatePolicyChoiceInput,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { AppException } from '../../common/exceptions/app.exception';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { RegulationReadsService } from '../accounting-regulations/regulation-reads.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import { IPolicyYearRow, PolicyReadsService } from './policy-reads.service';
import {
  composeStoredValue,
  findApplyRefusal,
  findChoiceErrors,
  IStoredChoice,
} from './policy.rules';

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
  ) {}

  /** Lựa chọn bước 3: saves the suggestion; the unique index keeps one of two parallel clicks. */
  async apply(
    user: IAuthUser,
    fiscalYearId: string,
    context: IAuditContext,
  ): Promise<IAccountingPolicyYear> {
    const companyId = workingCompanyOf(user);
    try {
      await this.prisma.serializable(async (tx) => {
        const year = await this.reads.findYearRow(tx, companyId, fiscalYearId);
        if ((await tx.accountingPolicyChoice.count({ where: { fiscalYearId } })) > 0) {
          throw this.alreadyApplied();
        }
        const choices = await this.reads.findSuggested(tx, year);
        const refusal = findApplyRefusal(choices);
        if (refusal) {
          throw refuse(HttpStatus.BAD_REQUEST, refusal, 'A value off the law has no regulation');
        }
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
        await this.auditLog.record(
          tx,
          context,
          entry(year, null, { applied: Object.fromEntries(choices.map((c) => [c.key, c.value])) }),
        );
      });
    } catch (error) {
      throw isUniqueViolation(error) ? this.alreadyApplied() : error;
    }
    return this.reads.findYear(companyId, fiscalYearId);
  }

  /** Lựa chọn bước 4, 5: checks 5a, 5c, 5e, then saves one choice of an applied year. */
  async update(
    user: IAuthUser,
    fiscalYearId: string,
    key: EAccountingPolicyKey,
    input: IUpdatePolicyChoiceInput,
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
    const next: IStoredChoice = {
      key,
      value: composeStoredValue(key, input.value),
      legalBasis: input.legalBasis.trim(),
      regulationId: input.regulationId,
      reason: input.reason?.trim() || null,
    };
    const noticeIds = await this.prisma.serializable(async (tx) => {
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
      await tx.accountingPolicyChoice.updateMany({
        where: { fiscalYearId, policyKey: key },
        data: {
          value: next.value,
          legalBasis: next.legalBasis,
          regulationId: next.regulationId,
          reason: next.reason,
        },
      });
      await this.auditLog.record(tx, context, entry(year, { ...current }, { ...next }));
      if (isPolicyValueAtLaw(key, next.value)) {
        return [];
      }
      return this.notifications.recordForAll(
        tx,
        await this.recipients.findForCatalogueChange(tx, companyId, user.id),
        {
          kind: ENotificationKind.PolicyChangedControl,
          payload: {
            actor: await this.permissions.composeActorLabel(tx, user.id, companyId, CHANGE_POLICY),
            at: new Date().toISOString(),
            policyKey: key,
            year: year.year,
            companyName: year.company.name,
          },
        },
      );
    });
    this.notifications.dispatchAll(noticeIds);
    return this.reads.findYear(companyId, fiscalYearId);
  }

  private alreadyApplied(): AppException {
    return refuse(HttpStatus.CONFLICT, EApiErrorCode.PolicyYearAlreadyApplied, 'Applied already');
  }
}
