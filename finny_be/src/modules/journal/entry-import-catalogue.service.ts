import {
  EDepartmentStatus,
  foldSearchText,
  IEntryImportChoices,
  normalizePartnerCode,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { CashSourceStatus, CatalogStatus, ExpenseItemStatus, Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { visibleAt } from '../accounts/account.view';
import { MisaAccountLookupService } from '../misa-accounts/misa-account-lookup.service';
import { findPartnersInUseByCode } from '../partners/partner-codes';
import { composeCatchUpRange } from './accounting-overview.rules';
import { IEntryImportAccounts } from './entry-import-account.rules';
import { tidyText } from './entry-import-cells';
import { IEntryImportCatalogues, voucherTypeKeyOf } from './entry-import-document.rules';
import { IEntryImportCalendar } from './entry-import-fault.rules';
import { IEntryImportRow, IEntryImportSideCells } from './entry-import-file.rules';
import { IEntryImportReferences } from './entry-import-line.rules';
import { LedgerCatalogService } from './ledger-catalog.service';

type TTx = Prisma.TransactionClient;

/** What a file is checked against, with the names the page tells besides. */
export interface IEntryImportCatalogueRead extends IEntryImportCatalogues {
  /** Of the old accounts, by code. */
  misaAccountNames: ReadonlyMap<string, string>;
  /** The company of an own account chosen, by the id of the account. */
  ownerNames: ReadonlyMap<string, string>;
}

const CODED = { id: true, code: true } as const;

const distinct = (values: readonly string[]): string[] =>
  [...new Set(values)].filter((value) => value !== '');

const byCode = <TRow extends { code: string }>(rows: readonly TRow[]): Map<string, TRow> =>
  new Map(rows.map((row) => [row.code, row]));

/** Everything the rows of a file and the choices made for it name, read in one go. */
@Injectable()
export class EntryImportCatalogueService {
  constructor(
    private readonly catalog: LedgerCatalogService,
    private readonly misaAccounts: MisaAccountLookupService,
  ) {}

  /**
   * With `lock`, in the transaction that makes the drafts: nobody changes the accounts until it
   * ends. It has locked the periods before (docs/conventions.md, the order of the locks).
   */
  async read(
    db: TTx,
    companyId: string,
    rows: readonly IEntryImportRow[],
    choices: IEntryImportChoices,
    { lock }: { lock: boolean },
  ): Promise<IEntryImportCatalogueRead> {
    const sides = rows.flatMap(({ debit, credit }) => [debit, credit]);
    return {
      ...(await this.readCalendar(db, companyId)),
      ...(await this.readAccounts(db, companyId, { sides, choices, lock })),
      ...(await this.readParties(db, companyId, sides)),
      ...(await this.readLists(db, companyId)),
      departments: await this.findDepartments(db, companyId, rows),
      expenseItems: await this.findExpenseItems(db, rows),
    };
  }

  private async readCalendar(db: TTx, companyId: string): Promise<IEntryImportCalendar> {
    const { firstPeriodStart } = await db.company.findUniqueOrThrow({
      where: { id: companyId },
      select: { firstPeriodStart: true },
    });
    return {
      range: composeCatchUpRange(
        firstPeriodStart === null ? null : fromDateColumn(firstPeriodStart),
      ),
      periods: await this.catalog.readCompanyPeriods(db, companyId),
    };
  }

  private async readAccounts(
    db: TTx,
    companyId: string,
    {
      sides,
      choices,
      lock,
    }: { sides: readonly IEntryImportSideCells[]; choices: IEntryImportChoices; lock: boolean },
  ): Promise<
    IEntryImportAccounts & Pick<IEntryImportCatalogueRead, 'misaAccountNames' | 'ownerNames'>
  > {
    const misaCodes = distinct(sides.map(({ misaAccountCode }) => misaAccountCode));
    const lookup = await this.misaAccounts.findFinnyAccounts(db, companyId, misaCodes);
    const typed = await db.account.findMany({
      where: {
        AND: [
          visibleAt(companyId),
          { code: { in: distinct(sides.map(({ accountCode }) => accountCode)) } },
        ],
      },
      select: CODED,
    });
    const chosenIds = distinct(
      [choices.misaAccounts, choices.accounts, choices.rows].flatMap((made) =>
        made.map(({ accountId }) => accountId),
      ),
    );
    const foundIds = [...lookup.values()].flatMap(({ account }) => account?.id ?? []);
    const accounts = await this.catalog.readAccounts(
      db,
      companyId,
      distinct([...typed.map(({ id }) => id), ...foundIds, ...chosenIds]),
      { lock },
    );
    const typedIds = new Set(typed.map(({ id }) => id));
    return {
      lookup,
      accounts,
      accountsByCode: byCode([...accounts.values()].filter(({ id }) => typedIds.has(id))),
      misaAccountNames: await this.findMisaAccountNames(db, misaCodes),
      ownerNames: await this.findOwnerNames(db, companyId, chosenIds),
    };
  }

  private async findMisaAccountNames(
    db: TTx,
    codes: readonly string[],
  ): Promise<Map<string, string>> {
    const rows = await db.misaAccount.findMany({
      where: { code: { in: [...codes] } },
      select: { code: true, name: true },
    });
    return new Map(rows.map(({ code, name }) => [code, name]));
  }

  /** 2s: only the own accounts of the working company can be chosen, so only its name is told. */
  private async findOwnerNames(
    db: TTx,
    companyId: string,
    accountIds: readonly string[],
  ): Promise<Map<string, string>> {
    const rows = await db.account.findMany({
      where: { id: { in: [...accountIds] }, companyId },
      select: { id: true, company: { select: { name: true } } },
    });
    return new Map(rows.map(({ id, company }) => [id, company?.name ?? '']));
  }

  private async readParties(
    db: TTx,
    companyId: string,
    sides: readonly IEntryImportSideCells[],
  ): Promise<Pick<IEntryImportReferences, 'partners' | 'employees'>> {
    const codes = distinct(sides.map(({ partyCode }) => partyCode));
    return {
      partners: await findPartnersInUseByCode(db, distinct(codes.map(normalizePartnerCode))),
      employees: byCode(
        await db.employee.findMany({ where: { companyId, code: { in: codes } }, select: CODED }),
      ),
    };
  }

  /** Lists short enough to read whole. */
  private async readLists(
    db: TTx,
    companyId: string,
  ): Promise<Pick<IEntryImportCatalogueRead, 'fundSources' | 'currencies' | 'voucherTypes'>> {
    const fundSources = await db.cashSource.findMany({
      where: { companyId, status: CashSourceStatus.ACTIVE },
      select: { ...CODED, accountId: true, currencyCode: true, status: true },
    });
    const currencies = await db.currency.findMany({
      where: { status: CatalogStatus.ACTIVE },
      select: { code: true },
    });
    // Nothing keeps two types from having one name: the lowest code goes last, and stands.
    const voucherTypes = await db.voucherType.findMany({
      where: { status: CatalogStatus.ACTIVE },
      orderBy: { code: 'desc' },
      select: { id: true, name: true },
    });
    return {
      fundSources: byCode(fundSources),
      currencies: new Set(currencies.map(({ code }) => code)),
      voucherTypes: new Map(
        voucherTypes.map((type) => [voucherTypeKeyOf(tidyText(type.name)), type]),
      ),
    };
  }

  private async findDepartments(
    db: TTx,
    companyId: string,
    rows: readonly IEntryImportRow[],
  ): Promise<IEntryImportReferences['departments']> {
    const codes = distinct(rows.map(({ departmentCode }) => departmentCode));
    return byCode(
      await db.department.findMany({
        where: { companyId, status: EDepartmentStatus.Active, code: { in: codes } },
        select: CODED,
      }),
    );
  }

  private async findExpenseItems(
    db: TTx,
    rows: readonly IEntryImportRow[],
  ): Promise<IEntryImportReferences['expenseItems']> {
    const names = distinct(rows.map(({ expenseItemName }) => foldSearchText(expenseItemName)));
    const items = await db.expenseItem.findMany({
      where: { nameFold: { in: names }, status: ExpenseItemStatus.ACTIVE },
      select: { ...CODED, nameFold: true },
    });
    return new Map(items.map(({ nameFold, ...item }) => [nameFold, item]));
  }
}
