import { EAuditAction, EAuditModule, EAuditObjectType, EJournalEntryStatus } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { readInBatches } from '../../database/in-batches';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { composeEntrySnapshot, SAVED_DRAFT_SELECT, toEntryInput } from './journal-entry-saved';
import { inOrderOf } from './unique-ids';

type TTx = Prisma.TransactionClient;

type TSavedDraft = Prisma.JournalEntryGetPayload<{ select: typeof SAVED_DRAFT_SELECT }>;

/**
 * Drafts gone for good: none has a number, so nothing of them stays but the audit log, which keeps
 * each one as it was, whether it went alone, with its import or with the cancellation of it.
 */
@Injectable()
export class JournalDraftDeletionService {
  constructor(private readonly save: JournalDraftSaveService) {}

  /**
   * The drafts an import still has. The caller holds their rows (`LedgerWriteService.lockEntries`)
   * and knows them to be drafts: one that is not undoes the whole write.
   */
  async deleteAll(
    tx: TTx,
    actor: IDraftActor,
    entryIds: readonly string[],
  ): Promise<IAuditEntry[]> {
    if (entryIds.length === 0) {
      return [];
    }
    const where = {
      companyId: actor.companyId,
      id: { in: [...entryIds] },
      status: EJournalEntryStatus.Draft,
      entryNumber: null,
    };
    // What the log keeps of a draft is all that is held of it.
    const auditEntries = await readInBatches(entryIds, async (batch) => {
      const drafts = await tx.journalEntry.findMany({
        where: { ...where, id: { in: batch } },
        select: SAVED_DRAFT_SELECT,
      });
      if (drafts.length !== batch.length) {
        throw new Error(`Only ${drafts.length} of ${batch.length} locked drafts could be read`);
      }
      return inOrderOf(batch, drafts).flatMap((draft) => this.composeAudits(actor, draft));
    });
    const deleted = await tx.journalEntry.deleteMany({ where });
    if (deleted.count !== entryIds.length) {
      throw new Error(`Only ${deleted.count} of ${entryIds.length} locked drafts could be deleted`);
    }
    return auditEntries;
  }

  /** Data-design section 6: the draft as it was, then one DELETE per file link it had. */
  composeAudits(actor: IDraftActor, draft: TSavedDraft): IAuditEntry[] {
    return [
      this.save.composeAuditEntry(EAuditAction.Delete, actor, draft.id, {
        before: composeEntrySnapshot(toEntryInput(draft), draft.totalAmount.toNumber()),
        after: null,
      }),
      ...draft.attachments.map((attachment): IAuditEntry => ({
        action: EAuditAction.Delete,
        objectType: EAuditObjectType.JournalEntryAttachment,
        module: EAuditModule.Fin13,
        objectId: attachment.id,
        companyId: actor.companyId,
        before: { journalEntryId: draft.id, storedFileId: attachment.storedFileId },
        after: null,
      })),
    ];
  }
}
