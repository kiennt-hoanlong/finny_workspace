import { EApiErrorCode, EAuditAction, EAuditObjectType, EControlSettingKey } from '@finny/shared';
import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { uniqueViolationFields } from '../../database/prisma-errors';
import { StaleRecordService } from '../access-control/stale-record.service';
import { ICurrentSetting } from './control-setting-values.service';
import { composeSettingTargetKey } from './control-setting.rules';

type TClient = Prisma.TransactionClient;

/** A setting about to change: whose, which, and what it was when this transaction read it. */
export interface ISettingEdit {
  companyId: string;
  key: EControlSettingKey;
  current: ICurrentSetting;
}

/** The row of a setting nobody had saved was added by a parallel save. */
export const isSettingTaken = (error: unknown): boolean => {
  const fields = uniqueViolationFields(error);
  return fields.includes('companyId') && fields.includes('key');
};

/**
 * Whoever saves a parameter or a CEO option first keeps it (FIN-02 2.3 dòng 6): a save made from an
 * older reading changes nothing. A setting never saved has no row, and `null` for a version.
 */
@Injectable()
export class ControlSettingVersionsService {
  constructor(private readonly staleRecords: StaleRecordService) {}

  /** Refuses an edit made from another version than the one in force. */
  async assertFresh(
    tx: TClient,
    edit: ISettingEdit,
    expectedUpdatedAt: string | null,
    context: IAuditContext,
  ): Promise<void> {
    const { updatedAt } = edit.current;
    if (updatedAt === null) {
      if (expectedUpdatedAt === null) return;
      throw new BadRequestException('The setting was never saved: its version is null');
    }
    if (expectedUpdatedAt === null || Date.parse(expectedUpdatedAt) !== updatedAt.getTime()) {
      throw await this.composeRefusal(tx, edit, updatedAt, context);
    }
  }

  /**
   * Writes the value over the version read, and no other. A first save that loses the unique index
   * throws (`isSettingTaken`): run again, the transaction sees the row and refuses.
   */
  async write(tx: TClient, edit: ISettingEdit, value: number, context: IAuditContext) {
    const {
      companyId,
      key,
      current: { updatedAt },
    } = edit;
    const data = { value: String(value), updatedById: context.actorId };
    if (updatedAt === null) {
      await tx.companyControlSetting.create({ data: { companyId, key, ...data } });
      return;
    }
    const { count } = await tx.companyControlSetting.updateMany({
      where: { companyId, key, updatedAt },
      data,
    });
    if (count === 0) {
      throw await this.composeRefusal(tx, edit, updatedAt, context);
    }
  }

  /** MSG-CHUNG-02, 03, from the line "Đổi chính sách" of the setting. */
  private async composeRefusal(
    tx: TClient,
    { companyId, key }: ISettingEdit,
    updatedAt: Date,
    context: IAuditContext,
  ): Promise<AppException> {
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      tx,
      {
        objectType: EAuditObjectType.ControlSetting,
        objectId: composeSettingTargetKey(companyId, key),
        companyId,
        actions: [EAuditAction.ChangePolicy],
      },
      updatedAt,
      context,
    );
    return new AppException(
      HttpStatus.CONFLICT,
      isOwn ? EApiErrorCode.ControlSettingChangedByYou : EApiErrorCode.ControlSettingChanged,
      'The setting was saved after it was read; nothing was saved',
      { mentions: [key, ...mentions] },
    );
  }
}
