import {
  EApiErrorCode,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerImportRowReason,
  EPartnerSource,
  FOREIGN_BANK_CODE,
  IPartnerImportAccountNote,
  IPartnerImportRowReasonDetail,
  TPartnerImportCells,
} from '@finny/shared';
import { HttpStatus } from '@nestjs/common';
import { PartnerImportRow, PartnerImportRowResult, Prisma } from '@prisma/client';
import { AppException } from '../../common/exceptions/app.exception';
import { ResolvePartnerImportRowDto } from './dto/resolve-partner-import-row.dto';
import { isPartnerCodeTaken, nextPartnerAutoCode } from './partner-codes';
import { IDuplicateProbe, IStoredSuggestion } from './partner-duplicates';
import { partnerCodeTakenError } from './partner-errors';
import {
  checkImportRow,
  IImportCatalogues,
  IImportEntry,
  splitGroupCodes,
  TReadFlag,
} from './partner-import-row.rules';
import { getImportCode } from './partner-import.view';
import { toPartnerMatchName } from './partner-match.rules';
import { insertPartner } from './partners.service';

/** A row's one result (QT-15), as it is written. */
export interface IRowOutcome {
  result: PartnerImportRowResult;
  reason: IPartnerImportRowReasonDetail | null;
  partnerId: string | null;
  isCodeAssigned: boolean;
  /** The partner was created without the bank account of the row (QT-28 d). */
  accountNote: IPartnerImportAccountNote | null;
  suggestions: IStoredSuggestion[];
  /** A row left waiting: what a later import compares its rows with (UC 4.6 step 4c). */
  waiting: IImportEntry | null;
}

const NO_OUTCOME = {
  reason: null,
  partnerId: null,
  isCodeAssigned: false,
  accountNote: null,
  suggestions: [],
  waiting: null,
} as const satisfies Omit<IRowOutcome, 'result'>;

export const rowReason = (
  code: EPartnerImportRowReason,
  value: string | null = null,
): IPartnerImportRowReasonDetail => ({ code, column: null, value });

export const errorOutcome = (reason: IPartnerImportRowReasonDetail): IRowOutcome => ({
  ...NO_OUTCOME,
  result: PartnerImportRowResult.ERROR,
  reason,
});

export const skippedOutcome = (reason: IPartnerImportRowReasonDetail): IRowOutcome => ({
  ...NO_OUTCOME,
  result: PartnerImportRowResult.SKIPPED,
  reason,
});

export const pendingOutcome = (
  entry: IImportEntry,
  suggestions: IStoredSuggestion[],
): IRowOutcome => ({
  ...NO_OUTCOME,
  result: PartnerImportRowResult.PENDING,
  reason: rowReason(EPartnerImportRowReason.DuplicateSuggested),
  suggestions,
  waiting: entry,
});

/** The row whose `entry` became the partner `partnerId`. */
export const importedOutcome = (
  partnerId: string,
  { code, bankAccount }: Pick<IImportEntry, 'code' | 'bankAccount'>,
): IRowOutcome => ({
  ...NO_OUTCOME,
  result: PartnerImportRowResult.IMPORTED,
  partnerId,
  isCodeAssigned: code === null,
  accountNote: bankAccount.note,
});

/** What the outcome writes on the row, every column of a result set again. */
export const toRowData = (
  outcome: IRowOutcome,
): Prisma.PartnerImportRowUncheckedUpdateManyInput => {
  const matchName = outcome.waiting ? toPartnerMatchName(outcome.waiting.name) : '';
  return {
    result: outcome.result,
    reasonCode: outcome.reason?.code ?? null,
    reasonColumn: outcome.reason?.column ?? null,
    reasonValue: outcome.reason?.value ?? null,
    partnerId: outcome.partnerId,
    isCodeAssigned: outcome.isCodeAssigned,
    accountFault: outcome.accountNote?.fault ?? null,
    accountColumn: outcome.accountNote?.column ?? null,
    suggestions: outcome.suggestions.map(({ partnerId, signals, matchedMergedId }) => ({
      partnerId,
      signals,
      matchedMergedId,
    })),
    matchName: matchName === '' ? null : matchName,
    taxCode: outcome.waiting?.taxCode ?? null,
    identityNo: outcome.waiting?.identityNo ?? null,
  };
};

export const importRowDecidedError = (): AppException =>
  new AppException(
    HttpStatus.CONFLICT,
    EApiErrorCode.PartnerImportRowDecided,
    'The row no longer waits for a choice',
  );

/** Whether `actorId` made this very choice for the row already: pressed twice, it is made once. */
export const isRowChoiceMade = (
  row: Pick<PartnerImportRow, 'decidedById' | 'reasonCode' | 'reasonValue' | 'partnerId'>,
  { action, partnerId, reason }: ResolvePartnerImportRowDto,
  actorId: string,
): boolean => {
  if (row.decidedById !== actorId) {
    return false;
  }
  const { SkippedByUser, UsedExisting } = EPartnerImportRowReason;
  switch (action) {
    case EPartnerImportRowAction.Skip:
      return row.reasonCode === SkippedByUser && row.reasonValue === (reason ?? null);
    case EPartnerImportRowAction.UseExisting:
      return row.reasonCode === UsedExisting && row.partnerId === partnerId;
    // Added, or ended by a fault found when it was checked again.
    case EPartnerImportRowAction.CreateNew:
      return row.reasonCode !== SkippedByUser && row.reasonCode !== UsedExisting;
  }
};

/**
 * UC 4.6 6c, before "Không phải, thêm đối tác mới" adds the partner of a row: the code the row came
 * with must still be free (QT-01). No other code is given in its place. A row without a code passes.
 */
export const assertRowCodeFree = async (
  tx: Prisma.TransactionClient,
  cells: TPartnerImportCells,
): Promise<void> => {
  const code = getImportCode(cells);
  if (code !== '' && (await isPartnerCodeTaken(tx, code))) {
    throw partnerCodeTakenError(code);
  }
};

/** The banks and groups a row names, read in the transaction that checks it. */
export const loadCatalogues = async (
  tx: Prisma.TransactionClient,
  cells: TPartnerImportCells,
): Promise<IImportCatalogues> => {
  const groupCodes = splitGroupCodes(cells[EPartnerImportColumn.GroupCodes]);
  const bankShortName = cells[EPartnerImportColumn.BankShortName]?.trim() ?? '';
  const groups =
    groupCodes.length === 0
      ? []
      : await tx.partnerGroup.findMany({
          where: { code: { in: groupCodes } },
          select: { id: true, code: true, isActive: true },
        });
  const banks =
    bankShortName === ''
      ? []
      : await tx.bank.findMany({
          // The template has no columns for the bank typed in at "Ngân hàng nước ngoài"
          // (QT-27.1 d): a row naming it names no bank of the catalogue.
          where: {
            shortName: { equals: bankShortName, mode: Prisma.QueryMode.insensitive },
            code: { not: FOREIGN_BANK_CODE },
          },
          select: { id: true, shortName: true },
        });
  return {
    groups: new Map(groups.map(({ id, code, isActive }) => [code, { id, isActive }])),
    banks: new Map(banks.map(({ id, shortName }) => [shortName.toLowerCase(), id])),
  };
};

/**
 * UC 4.6 step 4a and 4b: the checks of the row, then its code. A row that passes them is the
 * partner it would create; any other gets its result here. `readFlag` as for `checkImportRow`.
 */
export const checkRowAgainstDirectory = async (
  tx: Prisma.TransactionClient,
  cells: TPartnerImportCells,
  readFlag?: TReadFlag,
): Promise<IImportEntry | IRowOutcome> => {
  const check = checkImportRow(cells, await loadCatalogues(tx, cells), readFlag);
  if (check.reason) {
    return errorOutcome(check.reason);
  }
  // QT-16 b: a code a partner carries, or has as an old code, is never taken again.
  if (check.entry.code !== null && (await isPartnerCodeTaken(tx, check.entry.code))) {
    return skippedOutcome(rowReason(EPartnerImportRowReason.CodeExists));
  }
  return check.entry;
};

export const isRowOutcome = (value: IImportEntry | IRowOutcome): value is IRowOutcome =>
  'result' in value;

/**
 * UC 4.6 step 4c: a row with the name, tax code or ID number of a row of an earlier import that
 * still waits for a choice is skipped, so one partner is not asked about twice.
 */
export const isWaitingInEarlierImport = async (
  tx: Prisma.TransactionClient,
  earlierThan: Date,
  entry: IImportEntry,
): Promise<boolean> => {
  const matchName = toPartnerMatchName(entry.name);
  const same: Prisma.PartnerImportRowWhereInput[] = [
    ...(matchName === '' ? [] : [{ matchName }]),
    ...(entry.taxCode === null ? [] : [{ taxCode: entry.taxCode }]),
    ...(entry.identityNo === null ? [] : [{ identityNo: entry.identityNo }]),
  ];
  if (same.length === 0) {
    return false;
  }
  const waiting = await tx.partnerImportRow.count({
    where: {
      result: PartnerImportRowResult.PENDING,
      import: { createdAt: { lt: earlierThan } },
      OR: same,
    },
  });
  return waiting > 0;
};

export const toDuplicateProbe = (entry: IImportEntry): IDuplicateProbe => ({
  name: entry.name,
  taxCode: entry.taxCode,
  identityNo: entry.identityNo,
  bankAccountNo: entry.bankAccount.accountNo,
  phone: entry.phone,
  email: entry.email,
});

/**
 * UC 4.6 step 4e: the partner of the row, from Excel, given a code when the row had none, with
 * its bank account as the default one (QT-28 c). A wrong account is left out, and the row says so
 * (`importedOutcome`).
 */
export const createImportedPartner = async (
  tx: Prisma.TransactionClient,
  { code, groupIds, bankAccount, ...fields }: IImportEntry,
  actorId: string,
): Promise<{ id: string; code: string; name: string }> => {
  const partner = await insertPartner(
    tx,
    {
      code: code ?? (await nextPartnerAutoCode(tx)),
      groupIds,
      fields,
      source: EPartnerSource.Excel,
    },
    actorId,
  );
  if (bankAccount.account) {
    await tx.partnerBankAccount.create({
      data: { partnerId: partner.id, ...bankAccount.account, isDefault: true },
    });
  }
  return partner;
};
