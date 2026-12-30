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
import { EntryImportGapsService } from './entry-import-gaps.service';
import { EntryImportReadsService } from './entry-import-reads.service';
import { SAVED_ENTRY_SELECT } from './journal-entry-saved';

/**
 * "Dòng cần bổ sung trước khi ghi sổ", and "Lỗi khi ghi sổ" once it was tried (UC 4.17, 5a): what
 * keeps the drafts of an import from being posted as they are now.
 */
@Injectable()
export class EntryImportIssuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reads: EntryImportReadsService,
    private readonly gaps: EntryImportGapsService,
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
    const issues = await this.gaps.find(this.prisma, companyId, drafts, {
      canSeePayroll: await this.reads.canSeePayroll(user, companyId),
    });
    const from = (page - 1) * ADMIN_LIST_PAGE_SIZE;
    return new PaginatedResult(
      issues.slice(from, from + ADMIN_LIST_PAGE_SIZE).map(({ row }) => row),
      issues.length,
      { page, limit: ADMIN_LIST_PAGE_SIZE },
    );
  }
}
