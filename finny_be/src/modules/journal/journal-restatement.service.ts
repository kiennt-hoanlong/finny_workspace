import { IJournalIssue } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { composeRestatementIssue, findRestatedYear } from './journal-restatement.rules';
import { IPostingAccount, LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

export interface IRestatingEntry {
  description: string;
  lines: readonly { accountId: string }[];
}

/**
 * UC 4.4, step 6 and 6i: a material error is corrected through 4211 only once the statements of its
 * year are issued; until then the books of that year are corrected. Asked when an entry is saved,
 * posted and amended.
 */
@Injectable()
export class JournalRestatementService {
  constructor(private readonly catalog: LedgerCatalogService) {}

  async findIssues(
    tx: TTx,
    companyId: string,
    { description, lines }: IRestatingEntry,
    accounts: ReadonlyMap<string, IPostingAccount>,
  ): Promise<IJournalIssue[]> {
    const year = findRestatedYear({
      description,
      accountCodes: lines.map(({ accountId }) => accounts.get(accountId)?.code ?? ''),
    });
    if (year === null || !(await this.catalog.isAwaitingStatements(tx, companyId, year))) {
      return [];
    }
    return [composeRestatementIssue(year)];
  }
}
