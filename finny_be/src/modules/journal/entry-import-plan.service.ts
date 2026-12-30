import { IEntryImportChoices } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn } from '../../database/date-column';
import { indexEntryImportChoices } from './entry-import-account.rules';
import { EntryImportCatalogueService } from './entry-import-catalogue.service';
import { ICheckedEntryFile } from './entry-import-check.service';
import { IEntryImportLookupChoice, sortLookupChoices } from './entry-import-choice.rules';
import { checkEntryImportRows } from './entry-import-document.rules';
import { postingDayOf } from './entry-import-fault.rules';
import { IEntryImportRow } from './entry-import-file.rules';
import { findKnownEntries } from './entry-import-known';
import { IEntryImportPlan, planEntryImport } from './entry-import-plan.rules';
import { LedgerCatalogService } from './ledger-catalog.service';
import { LedgerWriteService } from './ledger-write.service';
import { uniqueIds } from './unique-ids';

type TTx = Prisma.TransactionClient;

/** Everything "Lập bút toán Nháp" writes, worked out under its locks. */
export interface ILockedImportPlan extends IEntryImportPlan, ICheckedEntryFile {
  /** Those the lookup table is to keep. */
  lookupChoices: IEntryImportLookupChoice[];
}

/** What a file makes, checked once more as it is made: the page showed it as things were then. */
@Injectable()
export class EntryImportPlanService {
  constructor(
    private readonly ledger: LedgerWriteService,
    private readonly catalog: LedgerCatalogService,
    private readonly catalogues: EntryImportCatalogueService,
  ) {}

  /**
   * Locks in the order of docs/conventions.md: the other files being made into drafts, the drafts that
   * are to take rows, the periods, then the accounts. Everything is read after its lock, so that
   * nobody changes it until the end of the transaction.
   */
  async lock(
    tx: TTx,
    companyId: string,
    rows: IEntryImportRow[],
    choices: IEntryImportChoices,
  ): Promise<ILockedImportPlan> {
    await this.ledger.lockEntryImports(tx, companyId);
    const targetIds = await this.ledger.lockEntries(
      tx,
      companyId,
      uniqueIds(choices.merges.map(({ journalEntryId }) => journalEntryId)),
    );
    await this.lockPeriods(tx, companyId, rows, targetIds);
    const catalogues = await this.catalogues.read(tx, companyId, rows, choices, { lock: true });
    const index = indexEntryImportChoices(choices);
    const documents = checkEntryImportRows(rows, catalogues, index);
    const known = await findKnownEntries(
      tx,
      companyId,
      documents.flatMap(({ documentNumber }) => documentNumber ?? []),
      // No total is told here.
      { seesPay: true },
    );
    return {
      ...planEntryImport(documents, { ...catalogues, known, canEdit: true }, index),
      rows,
      documents,
      catalogues,
      lookupChoices: sortLookupChoices(documents, catalogues, index).kept,
    };
  }

  /** The periods of the days of the file, and those of the drafts that are to take rows. */
  private async lockPeriods(
    tx: TTx,
    companyId: string,
    rows: readonly IEntryImportRow[],
    targetIds: readonly string[],
  ): Promise<void> {
    const targets = await tx.journalEntry.findMany({
      where: { id: { in: [...targetIds] } },
      select: { postingDate: true },
    });
    const days = new Set([
      ...rows.flatMap((row) => postingDayOf(row) ?? []),
      ...targets.map(({ postingDate }) => fromDateColumn(postingDate)),
    ]);
    const periods = await this.catalog.readCompanyPeriods(tx, companyId);
    await this.catalog.lockPeriods(
      tx,
      companyId,
      periods
        .filter(({ startDate, endDate }) =>
          [...days].some((day) => startDate <= day && day <= endDate),
        )
        .map(({ id }) => id),
    );
  }
}
