import {
  EAccountingPolicyKey,
  findPolicyDefinition,
  IAccountingPolicyChoice,
  IAccountingPolicyYear,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
  TPolicyValues,
} from '@finny/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { CatalogueUsageService } from '../journal/catalogue-usage.service';
import { composeSuggestedChoices, IStoredChoice, toPolicyValue } from './policy.rules';

type TClient = Prisma.TransactionClient;

/** A fiscal year as the policy screens need it. */
export interface IPolicyYearRow {
  id: string;
  companyId: string;
  year: number;
  company: { name: string };
}

const YEAR_SELECT = {
  id: true,
  companyId: true,
  year: true,
  company: { select: { name: true } },
} satisfies Prisma.FiscalYearSelect;

const CHOICE_SELECT = {
  policyKey: true,
  value: true,
  legalBasis: true,
  regulationId: true,
  reason: true,
} satisfies Prisma.AccountingPolicyChoiceSelect;

/** A choice as the screen shows it: with its version, `null` while it is only suggested. */
interface IShownChoice extends IStoredChoice {
  updatedAt: Date | null;
}

const SCREEN_ORDER = new Map(POLICY_DEFINITIONS.map((item, index) => [item.key, index]));

const byScreenOrder = (a: IStoredChoice, b: IStoredChoice): number =>
  (SCREEN_ORDER.get(a.key) ?? 0) - (SCREEN_ORDER.get(b.key) ?? 0);

/**
 * "Lựa chọn chính sách" of a fiscal year (UC 4.7 Lựa chọn bước 1 đến 3), and the values in force
 * that other modules read (QT-36 f): the saved ones, or the suggestion until the year applies.
 */
@Injectable()
export class PolicyReadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogueUsage: CatalogueUsageService,
  ) {}

  async findYear(companyId: string, fiscalYearId: string): Promise<IAccountingPolicyYear> {
    const year = await this.findYearRow(this.prisma, companyId, fiscalYearId);
    const saved = await this.findSavedChoices(year.id);
    const isApplied = saved.length > 0;
    const choices = isApplied ? saved : await this.composeUnsavedChoices(year);
    const isLocked = isApplied && (await this.hasPostedEntry(this.prisma, year));
    return {
      fiscalYearId: year.id,
      year: year.year,
      isApplied,
      choices: await this.toViews(choices, isLocked),
    };
  }

  /**
   * QT-36 a: once an applied year has an entry on the books, its choices stay. A write asks it
   * behind the lock of the periods of the year, through the `readBooks` of `writeBehindRowLock`.
   */
  hasPostedEntry(client: TClient, { id, companyId }: IPolicyYearRow): Promise<boolean> {
    return this.catalogueUsage.yearHasPostedEntry(client, companyId, id);
  }

  /** QT-36 f: what the year's documents are worked out with, whoever reads it. */
  async findValues(client: TClient, fiscalYearId: string): Promise<TPolicyValues> {
    const year = await client.fiscalYear.findUniqueOrThrow({
      where: { id: fiscalYearId },
      select: YEAR_SELECT,
    });
    const stored = await this.findStoredChoices(client, year.id);
    const choices = stored.length > 0 ? stored : await this.findSuggested(client, year);
    return Object.fromEntries(
      choices.map((choice) => [choice.key, toPolicyValue(choice.key, choice.value)]),
    ) as TPolicyValues;
  }

  /** A year of the company; one of another company is not found. */
  async findYearRow(
    client: TClient,
    companyId: string,
    fiscalYearId: string,
  ): Promise<IPolicyYearRow> {
    const year = await client.fiscalYear.findFirst({
      where: { id: fiscalYearId, companyId },
      select: YEAR_SELECT,
    });
    if (!year) {
      throw new NotFoundException('Fiscal year not found');
    }
    return year;
  }

  async findStoredChoice(
    client: TClient,
    fiscalYearId: string,
    key: EAccountingPolicyKey,
  ): Promise<IStoredChoice | null> {
    const row = await client.accountingPolicyChoice.findUnique({
      where: { fiscalYearId_policyKey: { fiscalYearId, policyKey: key } },
      select: CHOICE_SELECT,
    });
    return row && { ...row, key: row.policyKey };
  }

  /** Lựa chọn bước 3: from the year before when it applied its choices, by law otherwise. */
  async findSuggested(client: TClient, year: IPolicyYearRow): Promise<IStoredChoice[]> {
    const previous = await client.fiscalYear.findFirst({
      where: { companyId: year.companyId, year: year.year - 1 },
      select: { id: true },
    });
    const kept = previous ? await this.findStoredChoices(client, previous.id) : [];
    return composeSuggestedChoices(kept.length > 0 ? kept : null);
  }

  private async findStoredChoices(client: TClient, fiscalYearId: string): Promise<IStoredChoice[]> {
    const rows = await client.accountingPolicyChoice.findMany({
      where: { fiscalYearId },
      select: CHOICE_SELECT,
    });
    return rows.map((row) => ({ ...row, key: row.policyKey })).sort(byScreenOrder);
  }

  /** The value and its version come from one row: an edit is made from what was shown. */
  private async findSavedChoices(fiscalYearId: string): Promise<IShownChoice[]> {
    const rows = await this.prisma.accountingPolicyChoice.findMany({
      where: { fiscalYearId },
      select: { ...CHOICE_SELECT, updatedAt: true },
    });
    return rows.map((row) => ({ ...row, key: row.policyKey })).sort(byScreenOrder);
  }

  private async composeUnsavedChoices(year: IPolicyYearRow): Promise<IShownChoice[]> {
    const suggested = await this.findSuggested(this.prisma, year);
    return suggested.map((choice) => ({ ...choice, updatedAt: null }));
  }

  private async toViews(
    choices: readonly IShownChoice[],
    isLocked: boolean,
  ): Promise<IAccountingPolicyChoice[]> {
    const ids = choices.flatMap((choice) => (choice.regulationId ? [choice.regulationId] : []));
    const regulations = await this.prisma.accountingRegulation.findMany({
      where: { id: { in: ids } },
      select: { id: true, documentNo: true, signedFileId: true },
    });
    const byId = new Map(regulations.map((row) => [row.id, row]));
    return choices.map((choice) => {
      const regulation = choice.regulationId ? byId.get(choice.regulationId) : undefined;
      return {
        key: choice.key,
        value: choice.value,
        legalBasis: choice.legalBasis,
        regulation: regulation
          ? {
              id: regulation.id,
              documentNo: regulation.documentNo,
              isMissingFile: regulation.signedFileId === null,
            }
          : null,
        reason: choice.reason,
        isFixed: findPolicyDefinition(choice.key).isFixed,
        isLocked,
        isAtLaw: isPolicyValueAtLaw(choice.key, choice.value),
        updatedAt: choice.updatedAt?.toISOString() ?? null,
      };
    });
  }
}
