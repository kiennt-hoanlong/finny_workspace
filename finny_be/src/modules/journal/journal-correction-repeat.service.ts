import {
  EJournalAttachmentPurpose,
  EJournalEntryStatus,
  IAmendJournalEntryInput,
  IJournalEntryInput,
  IJournalNotice,
  IReverseJournalEntryInput,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { JournalEntryCheckService } from './journal-entry-check.service';
import {
  findSplitResets,
  IDraftContent,
  isLastChangedBy,
  isSameDraft,
  isSameReversal,
} from './journal-entry-repeat.rules';
import {
  toEntryInput,
  toSavedBookRates,
  toSavedReferences,
  TSavedContent,
  TSavedEntry,
} from './journal-entry-saved';
import { readRevisionSnapshot } from './journal-revision.view';

type TTx = Prisma.TransactionClient;

/** The entry as the correction finds it, under its lock. */
type TCorrectedEntry = TSavedEntry & { updatedById: string };

/** What an amendment answers besides the entry. */
interface IAmendmentAnswer {
  revisionNo: number;
  notices: IJournalNotice[];
}

/** What an entry on the books says, and what is sent of it. */
interface ISentContent {
  /** As the form would send it back, with the files attached. */
  saved: IDraftContent;
  sent: IJournalEntryInput;
  /** The files sent, each the entry has already as what it is attached as. */
  files: IDraftContent['attachments'];
}

/** What route 3.4 asks. */
export interface IReversalRequest {
  input: IReverseJournalEntryInput;
  idempotencyKey: string | null;
}

/**
 * A correction sent again by whoever made it, as after an answer that never came or a button
 * pressed twice (FIN-01 mục 6 dòng 7): it is in the books already, so nothing is written and the
 * answer is that of the first time. Asked under the lock of the entry, before whoever sends it is
 * told that the entry changed, and before a period locked since. `null`: it is another correction.
 */
@Injectable()
export class JournalCorrectionRepeatService {
  constructor(private readonly check: JournalEntryCheckService) {}

  /** "Sửa". `candidate`: what is sent, with what an amendment does not change (QT-63 b). */
  async findAmendment(
    tx: TTx,
    actorId: string,
    entry: TCorrectedEntry,
    { version, reason }: IAmendJournalEntryInput,
    candidate: IJournalEntryInput,
  ): Promise<IAmendmentAnswer | null> {
    if (!isLastChangedBy(entry, actorId, { version, leaves: EJournalEntryStatus.Posted })) {
      return null;
    }
    const { id: journalEntryId, revisionCount: revisionNo } = entry;
    const last = await tx.journalEntryRevision.findUnique({
      where: { journalEntryId_revisionNo: { journalEntryId, revisionNo } },
      select: { editedById: true, reason: true, before: true, after: true },
    });
    const isSameReason = last?.editedById === actorId && last.reason === reason;
    if (!isSameReason || !(await this.isAmended(tx, entry, candidate))) {
      return null;
    }
    const readSnapshot = (stored: Prisma.JsonValue) =>
      readRevisionSnapshot(stored, entry, { canSeePayroll: true });
    return {
      revisionNo,
      notices: findSplitResets(readSnapshot(last.before), readSnapshot(last.after)),
    };
  }

  /**
   * "Ghi đảo": the id of the posted reversal, known by the key it was made under, whatever became of
   * the original since, or as the last change of the original. Either way it answers only what it was
   * made from: with a box changed before it is sent again, the request is another one.
   */
  async findReversal(
    tx: TTx,
    actorId: string,
    original: Pick<TCorrectedEntry, 'id' | 'status' | 'version' | 'updatedById'>,
    { input, idempotencyKey }: IReversalRequest,
  ): Promise<string | null> {
    const made = await tx.journalEntry.findFirst({
      where: {
        reversesEntryId: original.id,
        status: EJournalEntryStatus.Posted,
        createdById: actorId,
      },
      select: {
        id: true,
        idempotencyKey: true,
        postingDate: true,
        reversalBasis: true,
        documentNumberSource: true,
        documentNumber: true,
        attachments: {
          where: { detachedAt: null, purpose: EJournalAttachmentPurpose.ReversalBasis },
          select: { storedFileId: true },
        },
      },
    });
    if (made === null) {
      return null;
    }
    const hasItsKey = idempotencyKey !== null && made.idempotencyKey === idempotencyKey;
    const sent = { version: input.version, leaves: EJournalEntryStatus.Reversed };
    if (!hasItsKey && !isLastChangedBy(original, actorId, sent)) {
      return null;
    }
    const isSame = isSameReversal(
      {
        ...made,
        postingDate: fromDateColumn(made.postingDate),
        basisFileIds: made.attachments.map(({ storedFileId }) => storedFileId),
      },
      input,
    );
    return isSame ? made.id : null;
  }

  /**
   * Whether an entry on the books, as `entry` has it in its version, says already what is sent. The
   * ids of the lines are not compared: a line added the first time is sent without one again. What
   * comes with an indicator chosen by hand never is: a correction does not save one (UC 4.14).
   */
  async isSaved(
    tx: TTx,
    entry: TSavedContent,
    { saved, sent, files }: ISentContent,
  ): Promise<boolean> {
    if (sent.cashFlowOverrides.length > 0) {
      return false;
    }
    const { header, lines } = await this.check.prepare(tx, entry.companyId, sent, {
      entryId: entry.id,
      origin: entry.origin,
      saved: toSavedReferences(entry),
      savedBookRates: toSavedBookRates(entry),
      lockPeriodIds: null,
      attachedFileCount: files.length,
    });
    return isSameDraft(saved, { ...header, lines, attachments: files });
  }

  /** A file is what it was attached as: the form sends the basis of a reversal back as any other. */
  private async isAmended(
    tx: TTx,
    entry: TCorrectedEntry,
    candidate: IJournalEntryInput,
  ): Promise<boolean> {
    const attachments = await tx.journalEntryAttachment.findMany({
      where: { journalEntryId: entry.id, detachedAt: null },
      select: { storedFileId: true, purpose: true, fileCategory: true, note: true },
    });
    const purposes = new Map(
      attachments.map(({ storedFileId, purpose }) => [storedFileId, purpose]),
    );
    return this.isSaved(tx, entry, {
      saved: { ...toEntryInput(entry), attachments },
      sent: candidate,
      files: candidate.attachments.map((file) => ({
        ...file,
        purpose: purposes.get(file.storedFileId) ?? file.purpose,
      })),
    });
  }
}
