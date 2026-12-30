import { EJournalEntryStatus, EJournalIssueCode, IJournalEntryImportOrigin } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { findPayrollLineIds } from './entry-import-known';
import { EntryImportLinesService } from './entry-import-lines.service';
import { IPlacedImportIssue, placeImportIssues } from './entry-import-posting.rules';
import { JournalBatchCheckService } from './journal-batch-check.service';
import { SAVED_ENTRY_SELECT, TSavedEntry } from './journal-entry-saved';

type TTx = Prisma.TransactionClient;

interface IGapReader {
  canSeePayroll: boolean;
}

interface IGapPageReader extends IGapReader {
  /** The lines the page shows one by one: the others are in a total. */
  visibleLineIds: ReadonlySet<string>;
}

/** What the page of an entry says of it besides the marks. */
type TGapsLeft = Pick<IJournalEntryImportOrigin, 'issues' | 'openCount'>;

export const NOTHING_LEFT: TGapsLeft = { issues: [], openCount: 0 };

/**
 * What keeps the drafts made of catch-up files from being posted as they are now (UC 4.17, 5a), for
 * the page of their import and for their own. Worked out each time it is read, so that it follows
 * whatever was completed, and by the checks of the posting itself. Whoever sees nobody's pay is not
 * told whom a line about it names (QT-59 d).
 */
@Injectable()
export class EntryImportGapsService {
  constructor(
    private readonly check: JournalBatchCheckService,
    private readonly lines: EntryImportLinesService,
  ) {}

  /** In the order of `drafts`: all those of an import, or one that has rows of files. */
  async find(
    db: TTx,
    companyId: string,
    drafts: readonly TSavedEntry[],
    { canSeePayroll }: IGapReader,
  ): Promise<IPlacedImportIssue[]> {
    if (drafts.length === 0) {
      return [];
    }
    const refused = await this.check.findRefused(db, companyId, {
      drafts,
      givesDocumentNumbers: false,
      extraIssues: await this.lines.findMarkIssues(db, drafts),
    });
    return placeImportIssues(refused, drafts, {
      fileNames: await this.lines.findOtherFileNames(db, drafts),
      hiddenLineIds: canSeePayroll
        ? new Set()
        : await findPayrollLineIds(
            db,
            drafts.map(({ id }) => id),
          ),
    });
  }

  /**
   * For the page of one draft: what its marks do not say, such as a box the file left empty, and how
   * many places are left in all, as many as the page of its import counts of it. The draft of
   * somebody else is told of the rows it took, and of nothing that was typed.
   */
  async describeDraft(
    db: TTx,
    { id, companyId }: { id: string; companyId: string },
    { canSeePayroll, visibleLineIds }: IGapPageReader,
  ): Promise<TGapsLeft> {
    const draft = await db.journalEntry.findFirst({
      where: { id, companyId, status: EJournalEntryStatus.Draft },
      select: SAVED_ENTRY_SELECT,
    });
    if (draft === null) {
      return NOTHING_LEFT;
    }
    const fromFiles = new Set(
      draft.lines.filter(({ entryImportRow }) => entryImportRow !== null).map((line) => line.id),
    );
    const isShown = (lineId: string | null): boolean =>
      lineId !== null && visibleLineIds.has(lineId);
    const left = (await this.find(db, companyId, [draft], { canSeePayroll })).filter(
      ({ lineId }) => draft.entryImportId !== null || (lineId !== null && fromFiles.has(lineId)),
    );
    const besidesMarks = left.filter(
      ({ lineId, row: { issue } }) =>
        issue.code !== EJournalIssueCode.ImportMarkStanding ||
        (lineId !== null && !isShown(lineId)),
    );
    return {
      issues: besidesMarks.map(({ lineId, row: { rowNo, fileName, issue } }) => ({
        lineId: isShown(lineId) ? lineId : null,
        rowNo,
        fileName,
        issue,
      })),
      openCount: left.length,
    };
  }
}
