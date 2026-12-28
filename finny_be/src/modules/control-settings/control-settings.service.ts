import {
  EApprovalBlockedAction,
  composePermissionCode,
  CONTROL_REASON_MAX_LENGTH,
  CONTROL_SETTING_DEFINITIONS,
  EApiErrorCode,
  EApprovalRequestKind,
  EApprovalTargetType,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  ECompanyRole,
  EControlSettingKey,
  EPermissionAction,
  findControlSettingDefinition,
  IChangeCeoOptionInput,
  IChangeControlSettingInput,
  IControlSetting,
  IControlSettings,
} from '@finny/shared';
import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { PermissionsService } from '../access-control/permissions.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { approvalRefusal } from '../approvals/approval-errors';
import { ApprovalsService } from '../approvals/approvals.service';
import { AuditLogService, IAuditEntry } from '../audit-log/audit-log.service';
import { ControlRecipientsService } from '../notifications/control-recipients.service';
import { ENotificationKind } from '../notifications/notification-kinds';
import { NotificationsService } from '../notifications/notifications.service';
import {
  CONTROL_SETTING_LABELS,
  describeControlChange,
} from '../notifications/policy-notice-templates';
import { ControlSettingValuesService } from './control-setting-values.service';
import { ControlSettingVersionsService, isSettingTaken } from './control-setting-versions.service';
import { composeSettingTargetKey, isSettingValueAllowed } from './control-setting.rules';

type TClient = Prisma.TransactionClient;

/** "Tổng giám đốc xác nhận khi đổi ngưỡng" (QT-88). */
const CONFIRMATION = EControlSettingKey.CeoConfirmsThresholdChange;
const CHANGE_POLICY = composePermissionCode(EAuditModule.Fin02, EPermissionAction.ChangePolicy);

const badRequest = (code: EApiErrorCode, message: string, mentions: string[] = []): AppException =>
  new AppException(HttpStatus.BAD_REQUEST, code, message, { mentions });

/** A control setting of a company changed, as the audit log keeps it (QT-85). */
export const composeSettingEntry = (
  companyId: string,
  key: EControlSettingKey,
  before: number,
  after: number,
  reason: string | null,
): IAuditEntry => ({
  action: EAuditAction.ChangePolicy,
  module: EAuditModule.Fin02,
  objectType: EAuditObjectType.ControlSetting,
  objectId: composeSettingTargetKey(companyId, key),
  companyId,
  before: { key, value: before },
  after: { key, value: after, ...(reason && { reason }) },
});

/**
 * "Tham số kiểm soát" and "Lựa chọn của Tổng giám đốc" of the working company (UC 4.7). A
 * parameter changes through "Đổi chính sách", at once or after the CEO confirms it (QT-82); a CEO
 * option only by a CEO of the company, whatever the matrix says (QT-88).
 */
@Injectable()
export class ControlSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly values: ControlSettingValuesService,
    private readonly versions: ControlSettingVersionsService,
    private readonly approvals: ApprovalsService,
    private readonly auditLog: AuditLogService,
    private readonly recipients: ControlRecipientsService,
    private readonly notifications: NotificationsService,
    private readonly permissions: PermissionsService,
  ) {}

  /** Tham số bước 1, Lựa chọn của Tổng giám đốc bước 1. */
  async findAll(user: IAuthUser): Promise<IControlSettings> {
    const companyId = workingCompanyOf(user);
    const keys = CONTROL_SETTING_DEFINITIONS.map((item) => item.key);
    const pending = await this.approvals.findPending(
      this.prisma,
      EApprovalTargetType.ControlSetting,
      keys.map((key) => composeSettingTargetKey(companyId, key)),
    );
    const settings: IControlSetting[] = await Promise.all(
      keys.map(async (key) => {
        const request = pending.find(
          (row) => row.targetKey === composeSettingTargetKey(companyId, key),
        );
        const { value, updatedAt } = await this.values.findCurrent(this.prisma, companyId, key);
        return {
          key,
          value,
          updatedAt: updatedAt?.toISOString() ?? null,
          pending: request
            ? {
                requestId: request.id,
                value: Number(request.data.value),
                canWithdraw: request.requesterId === user.id,
              }
            : null,
        };
      }),
    );
    const isCeoOption = (setting: IControlSetting): boolean =>
      findControlSettingDefinition(setting.key).isCeoOption;
    return {
      parameters: settings.filter((setting) => !isCeoOption(setting)),
      ceoOptions: settings.filter(isCeoOption),
      requiresCeoConfirmation:
        settings.find((setting) => setting.key === EControlSettingKey.CeoConfirmsThresholdChange)
          ?.value === 1,
      canEditCeoOptions: await this.isCeo(this.prisma, user.id, companyId),
    };
  }

  /**
   * Tham số bước 2, 3. With "Tổng giám đốc xác nhận khi đổi ngưỡng" on, the value waits in a
   * request and the old one stays in force (QT-82 e); off, it applies at once with the form's own
   * reason and the CEO is told (QT-82 f, g). A request already waiting is told before a
   * value saved since the form read it (2.3 dòng 6); while a request waits, nobody changes it. The
   * switch itself turned since then is told too: the form was filled in for the other way (US-04 E77, E78).
   */
  async changeParameter(
    user: IAuthUser,
    key: EControlSettingKey,
    input: IChangeControlSettingInput,
    context: IAuditContext,
  ): Promise<IControlSettings> {
    const companyId = workingCompanyOf(user);
    this.assertValue(key, input.value, false);
    const noticeIds = await this.saving(async (tx) => {
      const confirmation = await this.values.findCurrent(tx, companyId, CONFIRMATION);
      const isConfirmOn = confirmation.value === 1;
      const current = await this.values.findCurrent(tx, companyId, key);
      const before = current.value;
      const targetKey = composeSettingTargetKey(companyId, key);
      const isWaiting =
        (await this.approvals.findPending(tx, EApprovalTargetType.ControlSetting, [targetKey]))
          .length > 0;
      const edit = { companyId, key, current };
      if (!isWaiting) {
        await this.versions.assertFresh(
          tx,
          { companyId, key: CONFIRMATION, current: confirmation },
          input.expectedConfirmationUpdatedAt,
          context,
        );
      }
      if (isConfirmOn) {
        // One waiting is refused by `submit`, in its own words.
        if (!isWaiting) {
          await this.versions.assertFresh(tx, edit, input.expectedUpdatedAt, context);
        }
        return this.approvals.submit(
          tx,
          {
            kind: EApprovalRequestKind.ControlSettingChange,
            companyId,
            targetType: EApprovalTargetType.ControlSetting,
            targetKey,
            targetLabel: CONTROL_SETTING_LABELS[key],
            detail: describeControlChange(key, before, input.value),
            changes: [{ field: key, before: String(before), after: String(input.value) }],
            data: { key, value: input.value },
            reason: input.reason,
            evidenceFileIds: input.evidenceFileIds ?? [],
            requesterId: user.id,
          },
          context,
        );
      }
      const reason = input.reason.trim();
      if (reason.length === 0) {
        throw badRequest(EApiErrorCode.ControlReasonRequired, 'A reason is required');
      }
      if (reason.length > CONTROL_REASON_MAX_LENGTH) {
        throw badRequest(EApiErrorCode.ControlReasonTooLong, 'The reason is too long');
      }
      if (isWaiting) {
        throw approvalRefusal.targetLocked(
          EApprovalTargetType.ControlSetting,
          CONTROL_SETTING_LABELS[key],
          EApprovalBlockedAction.Update,
        );
      }
      await this.versions.assertFresh(tx, edit, input.expectedUpdatedAt, context);
      await this.versions.write(tx, edit, input.value, context);
      await this.auditLog.record(
        tx,
        context,
        composeSettingEntry(companyId, key, before, input.value, reason),
      );
      return this.recordChanged(tx, ENotificationKind.ControlSettingChangedControl, {
        recipientIds: await this.recipients.findForCatalogueChange(tx, companyId, user.id),
        actor: await this.permissions.composeActorLabel(tx, user.id, companyId, CHANGE_POLICY),
        companyId,
        key,
        before,
        after: input.value,
      });
    });
    this.notifications.dispatchAll(noticeIds);
    return this.findAll(user);
  }

  /** Lựa chọn của Tổng giám đốc bước 2, 3: in force at once; a waiting request keeps waiting (3b). */
  async changeCeoOption(
    user: IAuthUser,
    key: EControlSettingKey,
    input: IChangeCeoOptionInput,
    context: IAuditContext,
  ): Promise<IControlSettings> {
    const companyId = workingCompanyOf(user);
    this.assertValue(key, input.value, true);
    const noticeIds = await this.saving(async (tx) => {
      if (!(await this.isCeo(tx, user.id, companyId))) {
        const company = await tx.company.findUniqueOrThrow({
          where: { id: companyId },
          select: { name: true },
        });
        throw new AppException(
          HttpStatus.FORBIDDEN,
          EApiErrorCode.CeoOptionNotCeo,
          'Only a CEO of the company changes it',
          { mentions: [company.name] },
        );
      }
      const current = await this.values.findCurrent(tx, companyId, key);
      const before = current.value;
      const edit = { companyId, key, current };
      await this.versions.assertFresh(tx, edit, input.expectedUpdatedAt, context);
      await this.versions.write(tx, edit, input.value, context);
      await this.auditLog.record(
        tx,
        context,
        composeSettingEntry(companyId, key, before, input.value, null),
      );
      return this.recordChanged(tx, ENotificationKind.CeoOptionChangedControl, {
        recipientIds: await this.recipients.findForCeoOption(tx, companyId),
        actor: await this.permissions.composeHolderLabel(tx, user.id, ECompanyRole.Ceo),
        companyId,
        key,
        before,
        after: input.value,
      });
    });
    this.notifications.dispatchAll(noticeIds);
    return this.findAll(user);
  }

  /** Writes the value of a request the CEO confirms: nobody changed the parameter while it waited. */
  async save(
    tx: TClient,
    companyId: string,
    key: EControlSettingKey,
    value: number,
    userId: string,
  ): Promise<void> {
    await tx.companyControlSetting.upsert({
      where: { companyId_key: { companyId, key } },
      create: { companyId, key, value: String(value), updatedById: userId },
      update: { value: String(value), updatedById: userId },
    });
  }

  /** Once more when a parallel save added the row first: that run sees it, and refuses. */
  private async saving<T>(work: (tx: TClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.serializable(work);
    } catch (error) {
      if (!isSettingTaken(error)) throw error;
      return this.prisma.serializable(work);
    }
  }

  private assertValue(key: EControlSettingKey, value: number, isCeoOption: boolean): void {
    if (findControlSettingDefinition(key).isCeoOption !== isCeoOption) {
      throw badRequest(EApiErrorCode.ControlSettingWrongGroup, 'Not a setting of this group');
    }
    if (!isSettingValueAllowed(key, value)) {
      throw badRequest(EApiErrorCode.ControlValueOutOfRange, 'Outside Bảng 4.7d, 4.7e', [key]);
    }
  }

  private async isCeo(client: TClient, userId: string, companyId: string): Promise<boolean> {
    return (
      (await client.userCompanyRole.count({
        where: { userId, companyId, role: ECompanyRole.Ceo },
      })) > 0
    );
  }

  private async recordChanged(
    tx: TClient,
    kind:
      | typeof ENotificationKind.ControlSettingChangedControl
      | typeof ENotificationKind.CeoOptionChangedControl,
    facts: {
      recipientIds: string[];
      actor: string;
      companyId: string;
      key: EControlSettingKey;
      before: number;
      after: number;
    },
  ): Promise<string[]> {
    const company = await tx.company.findUniqueOrThrow({
      where: { id: facts.companyId },
      select: { name: true },
    });
    return this.notifications.recordForAll(tx, facts.recipientIds, {
      kind,
      payload: {
        actor: facts.actor,
        at: new Date().toISOString(),
        settingKey: facts.key,
        companyName: company.name,
        before: facts.before,
        after: facts.after,
      },
    });
  }
}
