import {
  EAuditAction,
  EAuditObjectType,
  ECashFlowIndicatorSource,
  EDocumentNumberSource,
  EJournalEntryKind,
  EJournalEntryStatus,
  findChosenCashLine,
  IJournalEntryInput,
  IJournalNotice,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { AuditLogService } from '../audit-log/audit-log.service';
import { valuesOf } from '../audit-log/record-history.rules';
import { ICashFlowChoice } from './journal-cash-flow.rules';
import { IDraftActor, JournalDraftSaveService } from './journal-draft-save.service';
import { IPreparedEntry } from './journal-entry-check.service';
import { isLastChangedBy, isSameDraft } from './journal-entry-repeat.rules';
import {
  SAVED_DRAFT_SELECT,
  toEntryInput,
  toSavedBookRates,
  toSavedReferences,
} from './journal-entry-saved';
import { JournalNumberingService } from './journal-numbering.service';
import {
  composeAttachmentNotices,
  composeNumberNotices,
  composeRepeatedNumberNotices,
} from './journal-posting-notice.rules';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** What the form of a draft sends; `post`: "Lưu và ghi sổ". */
export type TDraftInput = IJournalEntryInput & { post?: boolean };

/** The document number of an entry in the books, and what other entries may have it beside. */
const POSTED_NUMBER_SELECT = {
  id: true,
  origin: true,
  documentTypeId: true,
  documentDate: true,
  documentNumberSource: true,
  documentCycleKey: true,
  documentNumber: true,
  postedAt: true,
  lines: { select: { partnerId: true } },
} satisfies Prisma.JournalEntrySelect;

type TPostedNumber = Prisma.JournalEntryGetPayload<{ select: typeof POSTED_NUMBER_SELECT }>;

const SAVED_CASH_LINE_SELECT = {
  groupNo: true,
  contraAccountText: true,
  indicatorId: true,
  source: true,
  journalLine: { select: { lineNo: true } },
} satisfies Prisma.CashFlowLineSelect;

type TSavedCashLine = Prisma.CashFlowLineGetPayload<{ select: typeof SAVED_CASH_LINE_SELECT }>;

/** Whether the indicators chosen by hand, as a save left them, are those sent, in any order. */
const areChoicesOf = (
  cashLines: readonly TSavedCashLine[],
  choices: readonly ICashFlowChoice[],
): boolean => {
  const composeText = (chosen: readonly (TSavedCashLine | undefined)[]): string =>
    chosen
      .flatMap((cashLine) =>
        cashLine === undefined
          ? []
          : [`${cashLine.journalLine.lineNo} ${cashLine.groupNo} ${cashLine.indicatorId}`],
      )
      .sort()
      .join();
  const sent = choices.map((choice) => {
    const ofLine = cashLines.filter(({ journalLine }) => journalLine.lineNo === choice.lineNo);
    const cashLine = findChosenCashLine(ofLine, choice);
    // One the save found no cash line for was dropped then.
    return cashLine && { ...cashLine, indicatorId: choice.indicatorId };
  });
  const saved = cashLines.filter(({ source }) => source === ECashFlowIndicatorSource.Accountant);
  return composeText(saved) === composeText(sent);
};

/** A draft as a save leaves it, or as the same save sent again finds it. */
export interface ISavedDraft {
  id: string;
  /** What the posting that follows has to name. */
  version: number;
  prepared: IPreparedEntry;
  /** "Lưu và ghi sổ" sent again once it has posted the entry: nothing is left to post. */
  isPosted?: boolean;
}

/** A draft as the page that asks about it read it. */
export interface IReadDraft {
  id: string;
  version: number;
}

/**
 * A save or a posting sent again by whoever made it, as after an answer that never came or a button
 * pressed twice (FIN-01 mục 6 dòng 7 and 12): nothing is written and the answer is that of the first
 * time.
 */
@Injectable()
export class JournalDraftRepeatService {
  constructor(
    private readonly save: JournalDraftSaveService,
    private readonly numbering: JournalNumberingService,
    private readonly auditLog: AuditLogService,
  ) {}

  /**
   * The entry the caller saved last, when what is sent is that save again; `null` when it is another
   * one. Once "Lưu và ghi sổ" has posted it, only "Lưu và ghi sổ" is, and an indicator chosen by
   * hand on the books ("Sửa chỉ tiêu", UC 4.14) is no part of the save.
   */
  async findSaved(
    tx: TTx,
    { companyId, actorId }: IDraftActor,
    id: string,
    input: TDraftInput,
  ): Promise<ISavedDraft | null> {
    const saved = await tx.journalEntry.findFirst({
      where: { id, companyId, updatedById: actorId, kind: EJournalEntryKind.Normal },
      select: {
        ...SAVED_DRAFT_SELECT,
        cashFlowLines: { select: SAVED_CASH_LINE_SELECT },
      },
    });
    if (saved === null) {
      return null;
    }
    const isPosted = saved.status === EJournalEntryStatus.Posted && input.post === true;
    if (saved.status !== EJournalEntryStatus.Draft && !isPosted) {
      return null;
    }
    const { cashFlowOverrides: choices } = input;
    const isChosenOnBooks = isPosted && choices.length === 0;
    if (!isChosenOnBooks && !areChoicesOf(saved.cashFlowLines, choices)) {
      return null;
    }
    const prepared = await this.save.compose(tx, companyId, input, {
      entryId: id,
      origin: saved.origin,
      saved: toSavedReferences(saved),
      savedBookRates: toSavedBookRates(saved),
      attachedFileCount: input.attachments.length,
    });
    const isSame = isSameDraft(
      { ...toEntryInput(saved), attachments: saved.attachments },
      { ...prepared.header, lines: prepared.lines },
    );
    return isSame ? { id, version: saved.version, prepared, isPosted } : null;
  }

  /**
   * What the posting of a draft told the caller, when they have posted it as the page read it and
   * nothing changed it since: "Ghi sổ" sent again. `null` for any other entry, as for one in the
   * books already when the page read it, which its last change has only amended.
   */
  async findPosted(
    tx: TTx,
    { companyId, actorId }: IDraftActor,
    { id, version }: IReadDraft,
  ): Promise<IJournalNotice[] | null> {
    const posted = await tx.journalEntry.findFirst({
      where: {
        id,
        companyId,
        kind: EJournalEntryKind.Normal,
        postedById: actorId,
        revisionCount: 0,
      },
      select: { ...SAVED_DRAFT_SELECT, updatedById: true },
    });
    const sent = { version, leaves: EJournalEntryStatus.Posted };
    if (posted === null || !isLastChangedBy(posted, actorId, sent)) {
      return null;
    }
    const prepared = await this.save.compose(tx, companyId, toEntryInput(posted), {
      entryId: id,
      origin: posted.origin,
      saved: toSavedReferences(posted),
      savedBookRates: toSavedBookRates(posted),
      attachedFileCount: posted.attachments.length,
    });
    return this.findPostingNotices(tx, companyId, { id, prepared });
  }

  /** What the posting told whoever pressed "Lưu và ghi sổ", for the same press sent again. */
  async findPostingNotices(
    tx: TTx,
    companyId: string,
    { id, prepared }: Pick<ISavedDraft, 'id' | 'prepared'>,
  ): Promise<IJournalNotice[]> {
    const posted = await tx.journalEntry.findUniqueOrThrow({
      where: { id },
      select: POSTED_NUMBER_SELECT,
    });
    const lines = { objectType: EAuditObjectType.JournalEntry, objectId: id, companyId };
    const posting = await this.auditLog.findLastChange(tx, {
      ...lines,
      actions: [EAuditAction.Post],
    });
    // Its last save as a draft: a reversal that was cancelled since has left a line of its own.
    const lastSave = await this.auditLog.findLastChange(tx, {
      ...lines,
      actions: [EAuditAction.Create, EAuditAction.Update],
      match: posting === null ? undefined : { seq: { lt: posting.seq } },
    });
    // The number the form showed at that save: the one it sends by now is that of a next entry.
    const { expectedDocumentNumber } = valuesOf(lastSave?.after);
    return [
      ...composeNumberNotices(
        typeof expectedDocumentNumber === 'string' ? expectedDocumentNumber : null,
        posted.documentNumber ?? '',
      ),
      ...(await this.findRepeatedNumberNotices(tx, companyId, posted)),
      ...composeAttachmentNotices(prepared.missingAttachmentReasons, prepared, prepared.accounts),
    ];
  }

  /** The entry of other partners its typed number was on already when it was posted. */
  private async findRepeatedNumberNotices(
    tx: TTx,
    companyId: string,
    { id, documentNumberSource, documentCycleKey, postedAt, lines, ...posted }: TPostedNumber,
  ): Promise<IJournalNotice[]> {
    const { origin, documentDate, documentTypeId, documentNumber } = posted;
    if (
      documentNumberSource === EDocumentNumberSource.System ||
      documentTypeId === null ||
      documentCycleKey === null ||
      documentNumber === null ||
      postedAt === null
    ) {
      return [];
    }
    const number = { documentTypeId, cycleKey: documentCycleKey, documentNumber };
    const { repeats } = await this.numbering.findNumberUse(tx, companyId, {
      ...number,
      entryId: id,
      origin,
      documentDate: documentDate === null ? null : fromDateColumn(documentDate),
      partnerIds: uniqueIds(lines.map(({ partnerId }) => partnerId)),
      postedBefore: postedAt,
    });
    return composeRepeatedNumberNotices(repeats, number);
  }
}
