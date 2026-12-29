import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { PermissionsService } from '../access-control/permissions.service';
import { AuditLogService, ILastChange } from '../audit-log/audit-log.service';
import { describeChangeActor } from '../audit-log/change-actor';
import {
  ICashFlowEntryChange,
  ICashFlowLastChange,
  lastChangeOf,
} from './cash-flow-line-changes.rules';
import { TCashFlowGroupLine } from './cash-flow-line-group';
import { cashFlowLineErrors } from './cash-flow-line.errors';
import { JournalEntryChangesService } from './journal-entry-changes.service';

type TTx = Prisma.TransactionClient;

/** The entry of cash lines that moved since they were read, under its lock. */
export interface ICashFlowChangedEntry extends ICashFlowEntryChange {
  id: string;
  entryNumber: string | null;
}

/** Cash lines someone changed since the box that saves them read them (UC 4.14, 4c). */
@Injectable()
export class CashFlowLineChangesService {
  constructor(
    private readonly auditLog: AuditLogService,
    private readonly permissions: PermissionsService,
    private readonly entryChanges: JournalEntryChangesService,
  ) {}

  /**
   * Who changed the lines of one group last and when: another (MSG-CHUNG-02) or the caller
   * (MSG-CHUNG-03). When the entry was amended after that, the entry is what changed.
   */
  async describeChange(
    tx: TTx,
    entry: ICashFlowChangedEntry,
    lines: readonly TCashFlowGroupLine[],
    callerId: string,
  ): Promise<AppException> {
    const change = lastChangeOf(entry, lines);
    if (change.isOfEntry) {
      return this.entryChanges.describeChange(tx, entry.id, callerId);
    }
    const number = entry.entryNumber ?? '';
    const at = change.at.toISOString();
    if (change.actorId === callerId) {
      return cashFlowLineErrors.changedByYou([number, at]);
    }
    const logged = await this.findLogLine(tx, change, lines);
    const [name, role] = await describeChangeActor(logged, change.at, (line) =>
      this.permissions.findRoleOfChange(tx, line),
    );
    return cashFlowLineErrors.stale([number, name, role, at]);
  }

  /**
   * The log line of the change. A split is logged once, under the part it was asked from: the lines
   * are told by the group, which every log line of one names.
   */
  private async findLogLine(
    tx: TTx,
    change: ICashFlowLastChange,
    lines: readonly TCashFlowGroupLine[],
  ): Promise<ILastChange | null> {
    const [line] = lines;
    if (line === undefined) {
      return null;
    }
    const group = {
      journalEntryId: line.journalEntryId,
      lineNo: line.journalLine.lineNo,
      groupNo: line.groupNo,
    };
    return this.auditLog.findLastChange(tx, {
      objectType: EAuditObjectType.CashFlowLine,
      companyId: line.companyId,
      actions: [EAuditAction.Update],
      match: {
        actorId: change.actorId,
        occurredAt: { gte: change.at },
        AND: Object.entries(group).map(([key, equals]) => ({ after: { path: [key], equals } })),
      },
    });
  }
}
