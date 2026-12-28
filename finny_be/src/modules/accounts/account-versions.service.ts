import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { StaleRecordService } from '../access-control/stale-record.service';
import {
  accountChangedByYouError,
  accountChangedError,
  accountRemovedError,
} from './account-errors';
import { ACCOUNT_SELECT, TAccountRow, visibleAt } from './account.view';

/**
 * What a save of an account is logged as: a new control level, its own or one raised with its
 * parent (QT-81 c), is "Đổi chính sách".
 */
const SAVE_ACTIONS = [EAuditAction.Update, EAuditAction.Create, EAuditAction.ChangePolicy];

/** FIN-02 2.3 dòng 6: an account changed or deleted since the page read it. */
@Injectable()
export class AccountVersionsService {
  constructor(private readonly staleRecords: StaleRecordService) {}

  /**
   * The account to write, as the company sees it; one deleted since names who deleted it
   * (MSG-CHUNG-10). One of another company is not found, there or deleted (QT-01).
   */
  async findRow(
    db: Prisma.TransactionClient,
    id: string,
    companyId: string,
    context: IAuditContext,
  ): Promise<TAccountRow> {
    const row = await db.account.findFirst({
      where: { id, ...visibleAt(companyId) },
      select: ACCOUNT_SELECT,
    });
    return row ?? this.refuseMissing(db, id, companyId, context);
  }

  /** The refusal of `findRow`, for an account read another way: the parent of a new one. */
  async refuseMissing(
    db: Prisma.TransactionClient,
    id: string,
    companyId: string,
    context: IAuditContext,
  ): Promise<never> {
    // The log keeps a shared account under no company, an own one under its company.
    for (const ownerId of [undefined, companyId]) {
      const record = { objectType: EAuditObjectType.Account, objectId: id, companyId: ownerId };
      const removal = await this.staleRecords.describeRemoval(db, record, context);
      if (removal) {
        const { code } = removal.values;
        throw accountRemovedError(typeof code === 'string' ? code : '', removal.mentions);
      }
    }
    throw new NotFoundException('Account not found');
  }

  /** Refuses a save over a newer one: the caller's own (MSG-CHUNG-03) or another's (MSG-CHUNG-02). */
  async assertUnchanged(
    db: Prisma.TransactionClient,
    row: Pick<TAccountRow, 'id' | 'code' | 'companyId' | 'updatedAt'>,
    expectedUpdatedAt: string,
    context: IAuditContext,
  ): Promise<void> {
    if (row.updatedAt.getTime() === Date.parse(expectedUpdatedAt)) {
      return;
    }
    const { isOwn, mentions } = await this.staleRecords.describeChange(
      db,
      {
        objectType: EAuditObjectType.Account,
        objectId: row.id,
        companyId: row.companyId ?? undefined,
        actions: SAVE_ACTIONS,
      },
      row.updatedAt,
      context,
    );
    throw isOwn
      ? accountChangedByYouError(row.code, mentions)
      : accountChangedError(row.code, mentions);
  }
}
