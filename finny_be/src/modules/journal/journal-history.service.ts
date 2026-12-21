import { EAuditObjectType, EJournalHistoryAction, IJournalHistoryEntry } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { journalEntryErrors } from './journal-entry.errors';

const HISTORY_ACTIONS: readonly string[] = Object.values(EJournalHistoryAction);

const isHistoryAction = (action: string): action is EJournalHistoryAction =>
  HISTORY_ACTIONS.includes(action);

/**
 * Route 4.4 (FIN-21 QT-12): the milestones of one entry of the working company, newest first, read
 * from the audit log, the only record of what happened to it. Only the lines about the entry itself
 * count: a file attached or detached is written under its own object type, beside a line of the
 * entry when it comes with a save of the draft.
 */
@Injectable()
export class JournalHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  async readHistory(user: IAuthUser, id: string): Promise<IJournalHistoryEntry[]> {
    const companyId = workingCompanyOf(user);
    const entry = await this.prisma.journalEntry.findFirst({
      where: { id, companyId },
      select: { id: true },
    });
    if (entry === null) {
      throw journalEntryErrors.notFound();
    }
    const lines = await this.prisma.auditLog.findMany({
      where: {
        objectType: EAuditObjectType.JournalEntry,
        objectId: entry.id,
        companyId,
        action: { in: [...HISTORY_ACTIONS] },
      },
      orderBy: { seq: 'desc' },
      select: {
        seq: true,
        occurredAt: true,
        action: true,
        actor: { select: { id: true, name: true } },
      },
    });
    return lines.flatMap(({ seq, occurredAt, action, actor }) =>
      isHistoryAction(action)
        ? [
            {
              id: String(seq),
              action,
              actor: actor === null ? null : { id: actor.id, name: actor.name },
              at: occurredAt.toISOString(),
            },
          ]
        : [],
    );
  }
}
