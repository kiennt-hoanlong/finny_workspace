import { EAuditAction, EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IMPORT_MARK_SELECT, toSavedMark } from './entry-import-lines.service';
import { canDismissMark } from './entry-import-mark.rules';
import { entryImportErrors } from './entry-import.errors';
import { IJournalRequest } from './journal-access.service';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { journalEntryErrors } from './journal-entry.errors';
import { LedgerWriteService } from './ledger-write.service';

type TTx = Prisma.TransactionClient;

const DISMISSED_SELECT = {
  ...IMPORT_MARK_SELECT,
  journalEntry: { select: { id: true, status: true, entryNumber: true } },
} as const satisfies Prisma.EntryImportMarkSelect;

/** "Đã kiểm, bỏ dấu": somebody says that the draft is right as it is (UC 4.17, 2o, 2p). */
@Injectable()
export class EntryImportMarksService {
  constructor(
    private readonly drafts: JournalDraftSaveService,
    private readonly ledger: LedgerWriteService,
  ) {}

  /** The draft itself stays as it is, its version too: whoever has it open saves it all the same. */
  async dismiss({ user, audit }: IJournalRequest, markId: string): Promise<void> {
    const actor = { companyId: workingCompanyOf(user), actorId: user.id, at: new Date() };
    await this.drafts.inTransaction(audit, async (tx) => ({
      result: undefined,
      auditEntries: await this.dismissInside(tx, actor, markId),
    }));
  }

  private async dismissInside(tx: TTx, actor: IDraftActor, markId: string): Promise<IAuditEntry[]> {
    const { companyId, actorId, at } = actor;
    const found = await tx.entryImportMark.findFirst({
      where: { id: markId, journalEntry: { companyId } },
      select: { journalEntryId: true },
    });
    await this.ledger.lockEntries(tx, companyId, found === null ? [] : [found.journalEntryId]);
    const mark =
      found === null
        ? null
        : await tx.entryImportMark.findUnique({
            where: { id: markId },
            select: DISMISSED_SELECT,
          });
    if (mark === null) {
      // It went with its line, or with the draft.
      throw entryImportErrors.stale();
    }
    if (mark.dismissedAt !== null) {
      return [];
    }
    const { journalEntry: entry, code, rowNo } = mark;
    if (entry.status !== EJournalEntryStatus.Draft) {
      throw journalEntryErrors.notDraft(entry.status, entry.entryNumber);
    }
    if (!canDismissMark(toSavedMark(mark))) {
      throw journalEntryErrors.rejected(`The mark ${code} goes once the draft is completed`);
    }
    await tx.entryImportMark.update({
      where: { id: markId },
      data: { dismissedById: actorId, dismissedAt: at },
    });
    return [
      this.drafts.composeAuditEntry(EAuditAction.Update, actor, entry.id, {
        before: { entryImportMark: { code, rowNo, isDismissed: false } },
        after: { entryImportMark: { code, rowNo, isDismissed: true } },
      }),
    ];
  }
}
