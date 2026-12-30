import {
  EAccountDueDateSource,
  EAuditAction,
  EAuditModule,
  EAuditObjectType,
  EJournalEntryStatus,
  ON_BOOK_ENTRY_STATUSES,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { IAuditEntry } from '../audit-log/audit-log.service';

type TTx = Prisma.TransactionClient;

/**
 * What a partner has open at one company, in dong ("Số dư công nợ", FIN-03 mục 1). Every account
 * kept by partner counts, on the side its balance is on: an advance of a customer, held by the
 * credit side of 131, is payable. The two sides are never set off against each other.
 */
export interface IPartnerExposure {
  partnerId: string;
  companyId: string;
  /** The accounts where the partner stands on the debit side, together. */
  receivable: number;
  /** The accounts where the partner stands on the credit side, together. */
  payable: number;
  draftCount: number;
}

/** What a partner has open at one company on the accounts of one of its roles, in dong. */
export interface IPartnerRoleExposure {
  companyId: string;
  /** Those of the accounts where the partner stands on the debit side, together. */
  debit: number;
  /** Those where it stands on the credit side, together. Never set off against the others. */
  credit: number;
  /** A draft has a line of the partner on one of the accounts. */
  hasDraft: boolean;
}

/** The entries of a partner in one state, by voucher type. */
export interface IPartnerEntryCount {
  partnerId: string;
  companyId: string;
  /** `null`: the entry has none yet. */
  documentTypeName: string | null;
  isDraft: boolean;
  count: number;
}

/** An entry a file is attached to. */
export interface IFileEntry {
  id: string;
  /** Its own number, else the one of its voucher; a draft the system is to number has neither. */
  number: string | null;
  postingDate: Date;
  company: { name: string; shortName: string | null };
}

/** A draft a merge moved, as it stands now: one posted since has a number. */
export interface IMovedEntry {
  id: string;
  /** `null`: the entry has none yet. */
  documentTypeName: string | null;
  number: string | null;
  postingDate: Date;
  amount: number;
  company: { name: string; shortName: string | null };
}

export interface IMovePartnerDrafts {
  /** The partner merged. */
  fromId: string;
  /** The partner kept. */
  toId: string;
  actorId: string;
}

/**
 * The lines of a partner, with those of the partners merged into it: they are its own now. In the
 * books or in their MISA version.
 */
const linesOf = (partnerIds: readonly string[]): Prisma.JournalEntryWhereInput => {
  const lines = {
    some: {
      partner: {
        OR: [{ id: { in: [...partnerIds] } }, { mergedIntoId: { in: [...partnerIds] } }],
      },
    },
  };
  return { OR: [{ lines }, { misaVersion: { lines } }] };
};

/**
 * What FIN-13 tells FIN-03 of the entries that name a partner, and the one change FIN-03 asks of
 * them: a merge takes the drafts along (data-design 5.14). Everything runs in the transaction of
 * the caller. No company is asked for: the partners are of the whole group.
 */
@Injectable()
export class PartnerEntriesService {
  /** "Đã phát sinh 6 chứng từ" (FIN-03 QT-12 a): the drafts and the cancelled ones count too. */
  async countEntries(tx: TTx, partnerId: string): Promise<number> {
    return tx.journalEntry.count({ where: linesOf([partnerId]) });
  }

  /** "Đối tác đã có chứng từ ghi sổ" (FIN-03 mục 1): an entry in the books names it. */
  async hasPostedEntry(tx: TTx, partnerId: string): Promise<boolean> {
    const entry = await tx.journalEntry.findFirst({
      where: { ...linesOf([partnerId]), status: { in: [...ON_BOOK_ENTRY_STATUSES] } },
      select: { id: true },
    });
    return entry !== null;
  }

  /** The companies with an entry of any of these partners (FIN-03 QT-13.7 c, QT-25 d), by code. */
  async findCompaniesUsing(tx: TTx, partnerIds: readonly string[]): Promise<string[]> {
    const companies = await tx.company.findMany({
      where: { journalEntries: { some: linesOf(partnerIds) } },
      orderBy: { code: 'asc' },
      select: { id: true },
    });
    return companies.map(({ id }) => id);
  }

  /**
   * FIN-03 QT-11.1: every company where one of these partners still has a balance or a draft, over
   * the accounts with "Theo dõi đối tượng công nợ" on. What the partners merged into one of them
   * left is its own (QT-13.4).
   */
  async findExposures(tx: TTx, partnerIds: readonly string[]): Promise<IPartnerExposure[]> {
    const balances = await tx.$queryRaw<
      Pick<IPartnerExposure, 'partnerId' | 'companyId' | 'receivable' | 'payable'>[]
    >`
      SELECT "partnerId", "companyId",
        SUM(GREATEST("net", 0))::double precision AS "receivable",
        SUM(GREATEST(-"net", 0))::double precision AS "payable"
      FROM (
        SELECT o."partnerId", b."companyId", SUM(b."debit" - b."credit") AS "net"
        FROM (${this.ownersOf(partnerIds)}) o
        JOIN "account_party_balances" b ON b."partnerId" = o."id"
        JOIN "accounts" a ON a."id" = b."accountId" AND a."tracksPartner"
        GROUP BY o."partnerId", b."companyId", b."accountId"
      ) AS "byAccount"
      GROUP BY "partnerId", "companyId"`;
    const exposures = new Map<string, IPartnerExposure>();
    const exposureAt = (partnerId: string, companyId: string): IPartnerExposure => {
      const key = `${partnerId}:${companyId}`;
      const found = exposures.get(key) ?? {
        partnerId,
        companyId,
        receivable: 0,
        payable: 0,
        draftCount: 0,
      };
      exposures.set(key, found);
      return found;
    };
    for (const { partnerId, companyId, receivable, payable } of balances) {
      Object.assign(exposureAt(partnerId, companyId), { receivable, payable });
    }
    for (const { partnerId, companyId, isDraft, count } of await this.countByType(tx, partnerIds)) {
      exposureAt(partnerId, companyId).draftCount += isDraft ? count : 0;
    }
    return [...exposures.values()].filter(
      ({ receivable, payable, draftCount }) =>
        receivable !== 0 || payable !== 0 || draftCount !== 0,
    );
  }

  /**
   * FIN-03 QT-26 e: every company where the partner still has a balance, on either side, or a draft
   * on the accounts whose due date comes from one of `sources`. As in `findExposures`, what the
   * partners merged into it left is its own.
   */
  async findRoleExposures(
    tx: TTx,
    partnerId: string,
    sources: readonly EAccountDueDateSource[],
  ): Promise<IPartnerRoleExposure[]> {
    return tx.$queryRaw<IPartnerRoleExposure[]>`
      WITH "owners" AS (${this.ownersOf([partnerId])}),
      "roleAccounts" AS (
        SELECT "id" FROM "accounts" WHERE "dueDateSource"::text = ANY(${[...sources]}::text[])
      ),
      "found" AS (
        SELECT b."companyId", SUM(b."debit" - b."credit") AS "net", FALSE AS "isDraft"
        FROM "account_party_balances" b
        WHERE b."partnerId" IN (SELECT "id" FROM "owners")
          AND b."accountId" IN (SELECT "id" FROM "roleAccounts")
        GROUP BY b."companyId", b."accountId"
        UNION ALL
        SELECT e."companyId", 0, TRUE
        FROM "journal_entry_lines" l
        JOIN "journal_entries" e ON e."id" = l."journalEntryId"
        WHERE e."status" = 'DRAFT' AND l."partnerId" IN (SELECT "id" FROM "owners")
          AND l."accountId" IN (SELECT "id" FROM "roleAccounts")
      )
      SELECT "companyId",
        SUM(GREATEST("net", 0))::double precision AS "debit",
        SUM(GREATEST(-"net", 0))::double precision AS "credit",
        BOOL_OR("isDraft") AS "hasDraft"
      FROM "found"
      GROUP BY "companyId"
      HAVING BOOL_OR("isDraft" OR "net" <> 0)`;
  }

  /**
   * FIN-03 UC 4.7 3d: the codes of the accounts the partner has a balance on at a company. As in
   * `findExposures`, what the partners merged into it left is its own.
   */
  async findOpenAccountCodes(
    tx: TTx,
    { partnerId, companyId }: { partnerId: string; companyId: string },
  ): Promise<string[]> {
    const accounts = await tx.$queryRaw<{ code: string }[]>`
      SELECT a."code"
      FROM (${this.ownersOf([partnerId])}) o
      JOIN "account_party_balances" b ON b."partnerId" = o."id"
      JOIN "accounts" a ON a."id" = b."accountId" AND a."tracksPartner"
      WHERE b."companyId" = ${companyId}
      GROUP BY a."id", a."code"
      HAVING SUM(b."debit" - b."credit") <> 0
      ORDER BY a."code"`;
    return accounts.map(({ code }) => code);
  }

  /** The drafts of each partner and its entries in the books (FIN-03 UC 4.9 step 2). */
  async countByType(tx: TTx, partnerIds: readonly string[]): Promise<IPartnerEntryCount[]> {
    return tx.$queryRaw<IPartnerEntryCount[]>`
      SELECT o."partnerId", e."companyId", t."name" AS "documentTypeName",
        e."status" = 'DRAFT' AS "isDraft", COUNT(DISTINCT e."id")::integer AS "count"
      FROM (${this.ownersOf(partnerIds)}) o
      JOIN "journal_entry_lines" l ON l."partnerId" = o."id"
      JOIN "journal_entries" e ON e."id" = l."journalEntryId"
      LEFT JOIN "voucher_types" t ON t."id" = e."documentTypeId"
      WHERE e."status" = 'DRAFT' OR e."status"::text = ANY(${[...ON_BOOK_ENTRY_STATUSES]}::text[])
      GROUP BY o."partnerId", e."companyId", t."name", e."status" = 'DRAFT'
      ORDER BY t."name", e."companyId"`;
  }

  /** The partner rows whose lines count for `partnerIds`, each with the partner it counts for. */
  private ownersOf(partnerIds: readonly string[]): Prisma.Sql {
    const ids = [...partnerIds];
    return Prisma.sql`
      SELECT "id", COALESCE("mergedIntoId", "id") AS "partnerId" FROM "partners"
      WHERE "id" = ANY(${ids}::text[]) OR "mergedIntoId" = ANY(${ids}::text[])`;
  }

  /** How many entries each of these files is attached to; a file that none holds is left out. */
  async countByFile(tx: TTx, storedFileIds: readonly string[]): Promise<Map<string, number>> {
    const counts = await tx.journalEntryAttachment.groupBy({
      by: ['storedFileId'],
      where: { storedFileId: { in: [...storedFileIds] }, detachedAt: null },
      _count: { _all: true },
    });
    return new Map(counts.map(({ storedFileId, _count }) => [storedFileId, _count._all]));
  }

  /** The entries of these companies a file is attached to (FIN-21 UC-05 A2, UC-06 step 4). */
  async findOfFile(
    tx: TTx,
    storedFileId: string,
    companyIds: readonly string[],
  ): Promise<IFileEntry[]> {
    const entries = await tx.journalEntry.findMany({
      where: {
        companyId: { in: [...companyIds] },
        attachments: { some: { storedFileId, detachedAt: null } },
      },
      orderBy: [{ postingDate: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        entryNumber: true,
        documentNumber: true,
        postingDate: true,
        company: { select: { name: true, shortName: true } },
      },
    });
    return entries.map(({ entryNumber, documentNumber, ...entry }) => ({
      ...entry,
      number: entryNumber ?? documentNumber,
    }));
  }

  /**
   * FIN-03 QT-13.3 a: the drafts of the partner merged now name the partner kept, and so do the
   * suggestions learned from its entries (QT-43 b). What is in the books keeps the partner it was
   * posted with (QT-37). The entry rows are locked by id, as a posting locks its own before the
   * partners it names: call this before the partner rows are written.
   */
  async moveDrafts(
    tx: TTx,
    { fromId, toId, actorId }: IMovePartnerDrafts,
  ): Promise<{ movedIds: string[]; auditEntries: IAuditEntry[] }> {
    const drafts = await tx.$queryRaw<{ id: string; companyId: string }[]>`
      SELECT e."id", e."companyId" FROM "journal_entries" e
      WHERE e."status" = 'DRAFT' AND EXISTS (
        SELECT 1 FROM "journal_entry_lines" l
        WHERE l."journalEntryId" = e."id" AND l."partnerId" = ${fromId}
      )
      ORDER BY e."id"
      FOR UPDATE OF e`;
    const ids = drafts.map(({ id }) => id);
    if (ids.length > 0) {
      await tx.journalEntryLine.updateMany({
        where: { journalEntryId: { in: ids }, partnerId: fromId },
        data: { partnerId: toId },
      });
      await tx.cashFlowLine.updateMany({
        where: { journalEntryId: { in: ids }, contraPartnerId: fromId },
        data: { contraPartnerId: toId },
      });
      // The version: whoever has the draft open is told it changed, and saves nothing over this.
      await tx.journalEntry.updateMany({
        where: { id: { in: ids }, status: EJournalEntryStatus.Draft },
        data: { updatedById: actorId, version: { increment: 1 } },
      });
    }
    await this.moveSuggestions(tx, fromId, toId);
    return {
      movedIds: ids,
      auditEntries: drafts.map(({ id, companyId }) => ({
        action: EAuditAction.Update,
        objectType: EAuditObjectType.JournalEntry,
        module: EAuditModule.Fin13,
        objectId: id,
        companyId,
        before: { partnerId: fromId },
        after: { partnerId: toId },
      })),
    };
  }

  /** Of the entries a merge moved, those of these companies that are still there. */
  async findMoved(
    tx: TTx,
    entryIds: readonly string[],
    companyIds: readonly string[],
  ): Promise<IMovedEntry[]> {
    const entries = await tx.journalEntry.findMany({
      where: { id: { in: [...entryIds] }, companyId: { in: [...companyIds] } },
      orderBy: [{ postingDate: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      select: {
        id: true,
        documentType: { select: { name: true } },
        entryNumber: true,
        documentNumber: true,
        expectedDocumentNumber: true,
        postingDate: true,
        totalAmount: true,
        company: { select: { name: true, shortName: true } },
      },
    });
    return entries.map((entry) => ({
      id: entry.id,
      documentTypeName: entry.documentType?.name ?? null,
      number: entry.entryNumber ?? entry.documentNumber ?? entry.expectedDocumentNumber,
      postingDate: entry.postingDate,
      amount: entry.totalAmount.toNumber(),
      company: entry.company,
    }));
  }

  /** A pair both partners had is counted once, with the uses of the two. */
  private async moveSuggestions(tx: TTx, fromId: string, toId: string): Promise<void> {
    await tx.$executeRaw`
      INSERT INTO "posting_suggestion_stats" (
        "id", "companyId", "normalizedDescription", "partnerId", "expenseItemId", "dimensionKey",
        "debitAccountId", "creditAccountId", "useCount", "lastUsedAt"
      )
      SELECT gen_random_uuid()::text, "companyId", "normalizedDescription", ${toId},
        "expenseItemId", replace("dimensionKey", ${fromId}, ${toId}),
        "debitAccountId", "creditAccountId", "useCount", "lastUsedAt"
      FROM "posting_suggestion_stats" WHERE "partnerId" = ${fromId}
      ORDER BY "id"
      ON CONFLICT (
        "companyId", "normalizedDescription", "dimensionKey", "debitAccountId", "creditAccountId"
      ) DO UPDATE SET
        "useCount" = "posting_suggestion_stats"."useCount" + EXCLUDED."useCount",
        "lastUsedAt" = GREATEST("posting_suggestion_stats"."lastUsedAt", EXCLUDED."lastUsedAt")`;
    await tx.postingSuggestionStat.deleteMany({ where: { partnerId: fromId } });
  }
}
