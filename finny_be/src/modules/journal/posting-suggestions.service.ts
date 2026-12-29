import {
  EPermissionAction,
  EPostingSuggestionKind,
  ICodedRef,
  IHistoryPostingSuggestion,
  IPostingSuggestionQuery,
  IPostingSuggestions,
  ITemplatePostingSuggestion,
  POSTING_SUGGESTIONS_MAX,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CatalogStatus, ExpenseItemStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';
import { visibleAt } from '../accounts/account.view';
import { JournalAccessService } from './journal-access.service';
import { IPreviewRequest } from './journal-entry-preview.service';
import { journalEntryErrors } from './journal-entry.errors';
import { PROJECT_COST_EXPENSE_ITEM_CODE } from './ledger-catalog.rules';
import { matchesKeywords, normalizeSuggestionText, sortPairUses } from './posting-suggestion.rules';

const CODED_REF = { select: { id: true, code: true, name: true } } as const;
const ACCOUNT_REF = { select: { id: true, code: true, name: true, status: true } } as const;

/** UC 4.3: who fills the form of a new entry or of a draft. */
const SUGGESTION_CELLS = [EPermissionAction.Create, EPermissionAction.Update] as const;

/** What the question names, ready to look up; `null` for what it leaves out. */
interface ISuggestionAsk {
  normalizedDescription: string | null;
  partnerId: string | null;
  expenseItemId: string | null;
}

const toCodedRef = ({ id, code, name }: ICodedRef): ICodedRef => ({ id, code, name });

const toAsk = ({
  description,
  partnerId,
  expenseItemId,
}: IPostingSuggestionQuery): ISuggestionAsk => {
  const normalized = description === undefined ? '' : normalizeSuggestionText(description);
  return {
    normalizedDescription: normalized === '' ? null : normalized,
    partnerId: partnerId ?? null,
    expenseItemId: expenseItemId ?? null,
  };
};

/**
 * Route 1.7 (UC 4.3, QT-41 to QT-43): the pairs of accounts the company used with the same
 * description, partner and expense item, then the sample transactions whose keywords the description
 * holds; five at most. A suggestion naming an account out of use is not shown (exception 3a).
 */
@Injectable()
export class PostingSuggestionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: JournalAccessService,
  ) {}

  async suggest(
    { user, audit, path }: IPreviewRequest,
    query: IPostingSuggestionQuery,
  ): Promise<IPostingSuggestions> {
    const companyId = workingCompanyOf(user);
    await this.access.assertAnyCell(
      await this.access.read(user.id, companyId),
      SUGGESTION_CELLS,
      audit,
      path,
    );
    const ask = toAsk(query);
    if (
      ask.normalizedDescription === null &&
      ask.partnerId === null &&
      ask.expenseItemId === null
    ) {
      throw journalEntryErrors.rejected(
        'description, partnerId, expenseItemId: at least one of them, a description with letters',
      );
    }
    const [history, templates, lastExpenseItem] = await Promise.all([
      this.findHistory(companyId, ask),
      ask.normalizedDescription === null ? [] : this.findTemplates(ask.normalizedDescription),
      this.findLastExpenseItem(companyId, ask),
    ]);
    return {
      suggestions: [...history, ...templates].slice(0, POSTING_SUGGESTIONS_MAX),
      lastExpenseItem,
    };
  }

  /** QT-41 b: the statistics of this company only, every criterion asked for at once. */
  private async findHistory(
    companyId: string,
    ask: ISuggestionAsk,
  ): Promise<IHistoryPostingSuggestion[]> {
    const uses = await this.prisma.postingSuggestionStat.groupBy({
      by: ['debitAccountId', 'creditAccountId'],
      where: {
        companyId,
        ...(ask.normalizedDescription === null
          ? {}
          : { normalizedDescription: ask.normalizedDescription }),
        ...(ask.partnerId === null ? {} : { partnerId: ask.partnerId }),
        ...(ask.expenseItemId === null ? {} : { expenseItemId: ask.expenseItemId }),
      },
      _sum: { useCount: true },
      _max: { lastUsedAt: true },
    });
    const accounts = await this.findAccountsInUse(
      companyId,
      uses.flatMap(({ debitAccountId, creditAccountId }) => [debitAccountId, creditAccountId]),
    );
    const found = uses.flatMap(({ debitAccountId, creditAccountId, _sum, _max }) => {
      const debitAccount = accounts.get(debitAccountId);
      const creditAccount = accounts.get(creditAccountId);
      return debitAccount === undefined ||
        creditAccount === undefined ||
        _sum.useCount === null ||
        _max.lastUsedAt === null
        ? []
        : [{ debitAccount, creditAccount, useCount: _sum.useCount, lastUsedAt: _max.lastUsedAt }];
    });
    return sortPairUses(found).map(({ debitAccount, creditAccount, useCount, lastUsedAt }) => ({
      kind: EPostingSuggestionKind.History,
      debitAccount,
      creditAccount,
      useCount,
      lastUsedAt: lastUsedAt.toISOString(),
    }));
  }

  private async findAccountsInUse(
    companyId: string,
    ids: readonly string[],
  ): Promise<Map<string, ICodedRef>> {
    const rows = await this.prisma.account.findMany({
      where: {
        AND: [visibleAt(companyId), { id: { in: [...new Set(ids)] } }],
        status: CatalogStatus.ACTIVE,
      },
      select: { id: true, code: true, name: true },
    });
    return new Map(rows.map((row) => [row.id, toCodedRef(row)]));
  }

  /**
   * The sample transactions in use whose keywords the description holds (QT-41 a), in the order of
   * their codes. FIN-02 keeps a few dozen of them, shared by the group: read whole, matched here.
   */
  private async findTemplates(
    normalizedDescription: string,
  ): Promise<ITemplatePostingSuggestion[]> {
    const rows = await this.prisma.sampleEntry.findMany({
      where: { status: CatalogStatus.ACTIVE, keywords: { not: null } },
      orderBy: { code: 'asc' },
      select: {
        id: true,
        code: true,
        name: true,
        keywords: true,
        lines: {
          orderBy: { lineNo: 'asc' },
          select: { debitAccount: ACCOUNT_REF, creditAccount: ACCOUNT_REF },
        },
      },
    });
    const isInUse = ({ status }: { status: CatalogStatus }): boolean =>
      status === CatalogStatus.ACTIVE;
    return rows
      .filter(
        ({ keywords, lines }) =>
          matchesKeywords(normalizedDescription, keywords) &&
          lines.length > 0 &&
          lines.every(
            ({ debitAccount, creditAccount }) => isInUse(debitAccount) && isInUse(creditAccount),
          ),
      )
      .map(({ id, code, name, lines }) => ({
        kind: EPostingSuggestionKind.Template,
        template: { id, code, name },
        lines: lines.map(({ debitAccount, creditAccount }) => ({
          debitAccount: toCodedRef(debitAccount),
          creditAccount: toCodedRef(creditAccount),
        })),
      }));
  }

  /**
   * Bảng 4.2b row 8, data-design 3.14: the expense item in use of the row used last with the same
   * partner, else with the same description. Never "Chi phí cho dự án", which only a person chooses
   * (quy-tac, "Hạng mục chi phí và dự án trên dòng").
   */
  private async findLastExpenseItem(
    companyId: string,
    ask: ISuggestionAsk,
  ): Promise<ICodedRef | null> {
    const lastWith = async (
      where: Prisma.PostingSuggestionStatWhereInput,
    ): Promise<ICodedRef | null> => {
      const row = await this.prisma.postingSuggestionStat.findFirst({
        where: {
          companyId,
          ...where,
          expenseItem: {
            is: { status: ExpenseItemStatus.ACTIVE, code: { not: PROJECT_COST_EXPENSE_ITEM_CODE } },
          },
        },
        orderBy: [{ lastUsedAt: 'desc' }, { id: 'asc' }],
        select: { expenseItem: CODED_REF },
      });
      return row?.expenseItem ? toCodedRef(row.expenseItem) : null;
    };
    const byPartner = ask.partnerId === null ? null : await lastWith({ partnerId: ask.partnerId });
    if (byPartner !== null || ask.normalizedDescription === null) {
      return byPartner;
    }
    return lastWith({ normalizedDescription: ask.normalizedDescription });
  }
}
