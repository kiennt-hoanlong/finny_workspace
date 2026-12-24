import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AccountUsabilityService } from '../accounts/account-usability.service';
import { IAuditEntry } from '../audit-log/audit-log.service';
import { saveMisaAccountChoice } from './misa-account-choice';
import {
  checkSavedChoice,
  IMisaSaveRefusal,
  lookUpRow,
  TMisaLookupResult,
} from './misa-account-lookup.rules';

export interface IMisaChoiceInput {
  /** The company the entries are typed in for: it decides what may be posted to (issue #64). */
  companyId: string;
  actorId: string;
  /** The old MISA account. */
  code: string;
  /** The Finny account chosen for it. */
  accountId: string;
}

export type TSavedMisaChoice =
  | { isSaved: true; auditEntry: IAuditEntry; refusal: null }
  | { isSaved: false; auditEntry: null; refusal: IMisaSaveRefusal };

/**
 * The lookup for "Nhập bút toán nhập bù" (FIN-13 UC 4.17, QT-30 f, g). Both calls work in the
 * transaction of the caller and answer a reason instead of throwing: a line without an account is
 * shown for the accountant to choose, never an error of the file.
 *
 * Neither checks a permission: the route of FIN-13 asks for its "Tạo" cell, which is enough to keep
 * a choice here (QT-63 a).
 */
@Injectable()
export class MisaAccountLookupService {
  constructor(private readonly accounts: AccountUsabilityService) {}

  /** What each code gives at the company, by code. */
  async findFinnyAccounts(
    tx: Prisma.TransactionClient,
    companyId: string,
    codes: readonly string[],
  ): Promise<Map<string, TMisaLookupResult>> {
    const asked = [...new Set(codes)];
    const rows = await tx.misaAccount.findMany({
      where: { code: { in: asked } },
      select: { code: true, finnyAccountId: true },
    });
    const chart = await this.accounts.readAt(tx, companyId);
    const rowOf = new Map(rows.map((row) => [row.code, row]));
    return new Map(asked.map((code) => [code, lookUpRow(rowOf.get(code), chart)]));
  }

  /**
   * "Lưu vào bảng tra": the row takes the account, who chose it and when. The caller writes
   * `auditEntry` last in its transaction (`LedgerWriteService.run`), and has locked the account
   * with those of its entries, so it is not deleted meanwhile. The row is held until the end of the
   * transaction: two choices for it go one after the other, the later one staying.
   *
   * A caller with several choices saves them by code, lowest first, like every module that follows
   * the order of `LedgerWriteService.run`: two imports then never wait for each other.
   */
  async saveChoice(
    tx: Prisma.TransactionClient,
    { companyId, actorId, code, accountId }: IMisaChoiceInput,
  ): Promise<TSavedMisaChoice> {
    await tx.$queryRaw`SELECT "id" FROM "misa_accounts" WHERE "code" = ${code} FOR NO KEY UPDATE`;
    const row = await tx.misaAccount.findUnique({
      where: { code },
      select: { id: true, finnyAccount: { select: { id: true, code: true } } },
    });
    const account = (await this.accounts.readAt(tx, companyId)).get(accountId);
    const checked = checkSavedChoice(row, account);
    if (checked.refusal) {
      return { isSaved: false, auditEntry: null, refusal: checked.refusal };
    }
    const auditEntry = await saveMisaAccountChoice(tx, { ...checked, actorId });
    return { isSaved: true, auditEntry, refusal: null };
  }
}
