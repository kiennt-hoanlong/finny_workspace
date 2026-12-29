import { ELedgerPartnerScope, EPartnerMergeSuggestionStatus, ICodedRef } from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { fromDateColumn, toDateColumn } from '../../database/date-column';
import { liesInPeriods } from './ledger-range.rules';
import {
  composeCountedPartnerOf,
  IPartnerMergeFacts,
  IPartnerMergeStep,
} from './partner-merge-scope.rules';

type TTx = Prisma.TransactionClient;

/** The days a figure or a line is shown for, at one company. */
export interface IPartnerMergeView {
  companyId: string;
  from: string;
  to: string;
  /** `MERGED_INTO_KEPT` when left out. */
  partnerScope?: ELedgerPartnerScope;
}

export interface ICountedPartners {
  /** The partner the view shows what was posted to `partnerId` under; `null`: no such partner. */
  countedOf: (partnerId: string) => ICodedRef | null;
  /** Every partner whose postings the view shows under `partnerId`. */
  membersOf: (partnerId: string) => string[];
}

const PARTNER_SELECT = { id: true, code: true, name: true } satisfies Prisma.PartnerSelect;

const toCountedPartners = (
  partners: readonly ICodedRef[],
  countedIdOf: (partnerId: string) => string,
): ICountedPartners => {
  const refOf = new Map(partners.map(({ id, code, name }) => [id, { id, code, name }]));
  return {
    countedOf: (partnerId) => refOf.get(countedIdOf(partnerId)) ?? null,
    membersOf: (partnerId) => [...refOf.keys()].filter((id) => countedIdOf(id) === partnerId),
  };
};

/**
 * Where the books show the postings of a merged partner (QT-37). A merge never touches a line that
 * is posted: each view asks here, for its own days, which partner the line counts for.
 *
 * `mergedIntoId` says who is merged today, under the last partner kept. When, and into whom at
 * first, is read from the MERGED suggestions: confirming one writes it, with `decidedAt`, in the
 * transaction that merges. Whatever else comes to merge partners has to leave such a record too: a
 * merge without one counts in every view, one of locked periods included. The record of a merge
 * that was undone by hand in the database says nothing any more.
 */
@Injectable()
export class PartnerMergeScopeService {
  /** For `partnerIds` and every partner merged together with one of them. */
  async read(
    tx: TTx,
    view: IPartnerMergeView,
    partnerIds: readonly string[],
  ): Promise<ICountedPartners> {
    const asked = await tx.partner.findMany({
      where: { id: { in: [...new Set(partnerIds)] } },
      select: { ...PARTNER_SELECT, mergedIntoId: true },
    });
    if (view.partnerScope === ELedgerPartnerScope.OriginalOnly) {
      return toCountedPartners(asked, (id) => id);
    }
    // `mergedIntoId` always names the last partner kept, so one step finds all of them. One list to
    // a query: Prisma splits a long one, but not two, and a table may name every partner.
    const lastKeptIds = new Set(asked.map(({ id, mergedIntoId }) => mergedIntoId ?? id));
    const merged = await tx.partner.findMany({
      where: { mergedIntoId: { in: [...lastKeptIds] } },
      select: { ...PARTNER_SELECT, mergedInto: { select: PARTNER_SELECT } },
    });
    if (merged.length === 0) {
      return toCountedPartners(asked, (id) => id);
    }
    const kept = merged.flatMap(({ mergedInto }) => mergedInto ?? []);
    const mergesNow = merged.flatMap(({ id, mergedInto }) =>
      mergedInto ? { mergedId: id, keptId: mergedInto.id, at: null } : [],
    );
    return toCountedPartners(
      [...asked, ...merged, ...kept],
      composeCountedPartnerOf(await this.readFacts(tx, view, mergesNow)),
    );
  }

  /** `mergesNow`: who each merged partner stands under today, for a merge without a record. */
  private async readFacts(
    tx: TTx,
    { companyId, from, to }: IPartnerMergeView,
    mergesNow: readonly IPartnerMergeStep[],
  ): Promise<IPartnerMergeFacts> {
    const records = await tx.partnerMergeSuggestion.findMany({
      where: {
        status: EPartnerMergeSuggestionStatus.Merged,
        // Whoever one of them was merged into is one of them.
        keptPartnerId: {
          in: [...new Set(mergesNow.flatMap(({ mergedId, keptId }) => [mergedId, keptId]))],
        },
      },
      select: { firstPartnerId: true, secondPartnerId: true, keptPartnerId: true, decidedAt: true },
      // The last one stands, should a partner have two after a merge undone by hand.
      orderBy: { decidedAt: 'asc' },
    });
    const recordOf = new Map(
      records.flatMap(({ firstPartnerId, secondPartnerId, keptPartnerId, decidedAt }) => {
        if (keptPartnerId === null) {
          return [];
        }
        const mergedId = keptPartnerId === firstPartnerId ? secondPartnerId : firstPartnerId;
        return [[mergedId, { mergedId, keptId: keptPartnerId, at: decidedAt }] as const];
      }),
    );
    const periods = await tx.accountingPeriod.findMany({
      where: {
        companyId,
        startDate: { lte: toDateColumn(to) },
        endDate: { gte: toDateColumn(from) },
      },
      orderBy: { startDate: 'asc' },
      select: {
        id: true,
        startDate: true,
        endDate: true,
        isPreLocked: true,
        lockEvents: { select: { action: true, occurredAt: true } },
      },
    });
    return {
      steps: mergesNow.map((merge) => recordOf.get(merge.mergedId) ?? merge),
      // One that only fills the first year has no entry and no history: it was never open.
      periodIds: periods.filter(({ isPreLocked }) => !isPreLocked).map(({ id }) => id),
      isWithinPeriods: liesInPeriods(
        { from, to },
        periods.map(({ id, startDate, endDate }) => ({
          id,
          startDate: fromDateColumn(startDate),
          endDate: fromDateColumn(endDate),
        })),
      ),
      lockChanges: periods.flatMap(({ id, lockEvents }) =>
        lockEvents.map(({ action, occurredAt }) => ({ periodId: id, action, at: occurredAt })),
      ),
    };
  }
}
