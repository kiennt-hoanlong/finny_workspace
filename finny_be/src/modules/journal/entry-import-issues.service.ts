import {
  ADMIN_LIST_PAGE_SIZE,
  EJournalEntryStatus,
  IEntryImportIssue,
  IEntryImportPageQuery,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { PaginatedResult } from '../../common/dto/paginated-result';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { findPayrollLineIds } from './entry-import-known';
import { EntryImportLinesService } from './entry-import-lines.service';
import { composeImportIssues } from './entry-import-posting.rules';
import { EntryImportReadsService } from './entry-import-reads.service';
import { JournalBatchPostingService } from './journal-batch-posting.service';
import { SAVED_ENTRY_SELECT } from './journal-entry-saved';

/**
 * "Dòng cần bổ sung trước khi ghi sổ", and "Lỗi khi ghi sổ" once it was tried (UC 4.17, 5a): what
 * keeps the drafts of an import from being posted as they are now. Worked out each time it is read, so
 * that it follows whatever was completed, and by the checks of the posting itself. Whoever sees
 * nobody's pay is not told whom a line about it names (QT-59 d).
 */
@Injectable()
export class EntryImportIssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: EntryImportReadsService,
    private readonly lines: EntryImportLinesService,
    private readonly batch: JournalBatchPostingService,
  ) {}

  async list(
    user: IAuthUser,
    id: string,
    { page = 1 }: IEntryImportPageQuery,
  ): Promise<PaginatedResult<IEntryImportIssue>> {
    const companyId = workingCompanyOf(user);
    await this.reads.assertFound(companyId, id);
    const drafts = await this.prisma.journalEntry.findMany({
      where: { companyId, entryImportId: id, status: EJournalEntryStatus.Draft },
      orderBy: { entryImportRow: 'asc' },
      select: SAVED_ENTRY_SELECT,
    });
    const refused = await this.batch.findRefused(this.prisma, companyId, {
      drafts,
      givesDocumentNumbers: false,
      extraIssues: await this.lines.findMarkIssues(this.prisma, drafts),
    });
    const issues = composeImportIssues(refused, drafts, {
      fileNames: await this.readOtherFiles(id),
      hiddenLineIds: (await this.reads.canSeePayroll(user, companyId))
        ? new Set()
        : await findPayrollLineIds(
            this.prisma,
            drafts.map((draft) => draft.id),
          ),
    });
    const from = (page - 1) * ADMIN_LIST_PAGE_SIZE;
    return new PaginatedResult(issues.slice(from, from + ADMIN_LIST_PAGE_SIZE), issues.length, {
      page,
      limit: ADMIN_LIST_PAGE_SIZE,
    });
  }

  /** By line: the file of the rows another import added to a draft of this one (2k). */
  private async readOtherFiles(id: string): Promise<Map<string, string>> {
    const lines = await this.prisma.journalEntryLine.findMany({
      where: {
        journalEntry: { entryImportId: id, status: EJournalEntryStatus.Draft },
        AND: [{ entryImportId: { not: null } }, { entryImportId: { not: id } }],
      },
      select: {
        id: true,
        entryImport: { select: { storedFile: { select: { fileName: true } } } },
      },
    });
    return new Map(
      lines.flatMap(({ id: lineId, entryImport }) =>
        entryImport === null ? [] : [[lineId, entryImport.storedFile.fileName] as const],
      ),
    );
  }
}
