import {
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerStatus,
  IPartnerSaveMergeSuggestion,
} from '@finny/shared';
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ScheduledJobsService } from '../../common/jobs/scheduled-jobs.service';
import { isForeignKeyViolation, isUniqueViolation } from '../../database/prisma-errors';
import { PrismaService } from '../../database/prisma.service';
import {
  findDuplicatePairs,
  IDuplicatePair,
  IScannedPartner,
  pairKey,
} from './partner-duplicate-pairs';
import { PARTNER_MATCH_SELECT, PartnerNameIndex } from './partner-duplicates';
import { identityNosOf, toEmailKey, toPhoneKey } from './partner-match.rules';
import { MATCHED_PARTNER } from './partner-scope';

const { Pending, Rejected } = EPartnerMergeSuggestionStatus;

const SCAN_SELECT = {
  ...PARTNER_MATCH_SELECT,
  code: true,
  createdAt: true,
} as const satisfies Prisma.PartnerSelect;

/** A suggestion a scan wrote, with the pair it is for. */
interface ISuggestedPair {
  id: string;
  pair: IDuplicatePair;
}

/** The partners a scan pairs: neither merged nor deleted, nor "Khách lẻ" (QT-23 b). */
const SCANNED = {
  status: { not: EPartnerStatus.Merged },
  ...MATCHED_PARTNER,
} satisfies Prisma.PartnerWhereInput;

/** QT-23 d: a person rejected it, or an accountant answered "Không phải, thêm đối tác mới". */
const REMEMBERED = {
  status: Rejected,
  decidedById: { not: null },
} satisfies Prisma.PartnerMergeSuggestionWhereInput;

/** The suggestions the scan leaves a pair alone for: one waiting, or the pair remembered. */
const TAKEN = {
  OR: [{ status: Pending }, REMEMBERED],
} satisfies Prisma.PartnerMergeSuggestionWhereInput;

const ofPair = (firstId: string, secondId: string): Prisma.PartnerMergeSuggestionWhereInput => ({
  OR: [
    { firstPartnerId: firstId, secondPartnerId: secondId },
    { firstPartnerId: secondId, secondPartnerId: firstId },
  ],
});

/** Kept in `scheduled_jobs`: never renamed. */
const NIGHTLY_SCAN = 'partner-duplicate-scan';

/**
 * QT-23 b: the system looks for partners that may be one, every night at 01:00 and once an edit of
 * a partner is saved, and suggests each pair it finds for an accountant to decide. It never
 * merges, never suggests a remembered pair, and leaves a pair with a suggestion waiting alone.
 */
@Injectable()
export class PartnerDuplicateScanService implements OnModuleInit {
  private readonly logger = new Logger(PartnerDuplicateScanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jobs: ScheduledJobsService,
  ) {}

  onModuleInit(): void {
    this.jobs.register({
      name: NIGHTLY_SCAN,
      at: { hour: 1, minute: 0 },
      run: async (isStopping) => {
        const suggested = await this.scanAll(isStopping);
        this.logger.log(`The nightly duplicate scan suggested ${suggested} pairs`);
      },
    });
  }

  /** Every pair of partners not merged. Answers with the number of suggestions made. */
  async scanAll(isStopping: () => boolean = () => false): Promise<number> {
    const partners = await this.prisma.partner.findMany({ where: SCANNED, select: SCAN_SELECT });
    return (await this.save(findDuplicatePairs(partners), isStopping)).length;
  }

  /** The pairs of one partner, after it was edited. Answers with the suggestions made. */
  async scanPartner(partnerId: string): Promise<IPartnerSaveMergeSuggestion[]> {
    const partner = await this.prisma.partner.findFirst({
      where: { id: partnerId, ...SCANNED },
      select: SCAN_SELECT,
    });
    if (!partner) {
      return [];
    }
    const candidates = await this.prisma.partner.findMany({
      where: { id: { in: await this.findCandidateIds(partner) }, ...SCANNED },
      select: SCAN_SELECT,
    });
    const suggested = await this.save(
      findDuplicatePairs([partner, ...candidates], partnerId),
      () => false,
      partnerId,
    );
    return suggested.map(({ id, pair }) => {
      const other = pair.first.id === partnerId ? pair.second : pair.first;
      return { id, other: { id: other.id, code: other.code, name: other.name } };
    });
  }

  /** The partners that may pair with `partner`: those sharing a value, and the close names. */
  private async findCandidateIds(partner: IScannedPartner): Promise<string[]> {
    const shared: Prisma.PartnerWhereInput[] = [];
    if (partner.taxCode !== null) {
      shared.push({ taxCode: partner.taxCode });
    }
    if (partner.internalCompanyId !== null) {
      shared.push({ internalCompanyId: partner.internalCompanyId });
    }
    const identityNos = identityNosOf(partner);
    if (identityNos.length > 0) {
      shared.push(
        { identityNo: { in: identityNos } },
        { otherIdentityNos: { hasSome: identityNos } },
      );
    }
    if (partner.bankAccounts.length > 0) {
      const accountNos = partner.bankAccounts.map(({ accountNo }) => accountNo);
      shared.push({ bankAccounts: { some: { accountNo: { in: accountNos } } } });
    }
    const email = partner.email === null ? '' : toEmailKey(partner.email);
    if (email !== '') {
      shared.push({ email: { equals: email, mode: Prisma.QueryMode.insensitive } });
    }
    const ids = new Set<string>();
    if (shared.length > 0) {
      const found = await this.prisma.partner.findMany({
        where: { OR: shared },
        select: { id: true },
      });
      found.forEach(({ id }) => ids.add(id));
    }
    const phone = partner.phone === null ? '' : toPhoneKey(partner.phone);
    if (phone !== '') {
      const found = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT "id" FROM "partners"
        WHERE regexp_replace("phone", '[[:space:].-]', '', 'g') = ${phone}`;
      found.forEach(({ id }) => ids.add(id));
    }
    const names = await PartnerNameIndex.load(this.prisma);
    for (const name of [partner.name, ...partner.aliases.map((alias) => alias.name)]) {
      const { same, similar } = names.match(name);
      same.forEach((id) => ids.add(id));
      similar.forEach((id) => ids.add(id));
    }
    ids.delete(partner.id);
    return [...ids];
  }

  private async save(
    pairs: readonly IDuplicatePair[],
    isStopping: () => boolean,
    partnerId?: string,
  ): Promise<ISuggestedPair[]> {
    if (pairs.length === 0) {
      return [];
    }
    const taken = await this.prisma.partnerMergeSuggestion.findMany({
      where: {
        ...TAKEN,
        ...(partnerId === undefined
          ? {}
          : { AND: [{ OR: [{ firstPartnerId: partnerId }, { secondPartnerId: partnerId }] }] }),
      },
      select: { firstPartnerId: true, secondPartnerId: true },
    });
    const takenKeys = new Set(
      taken.map(({ firstPartnerId, secondPartnerId }) => pairKey(firstPartnerId, secondPartnerId)),
    );
    const suggested: ISuggestedPair[] = [];
    for (const pair of pairs) {
      if (isStopping()) {
        break;
      }
      const isTaken = takenKeys.has(pairKey(pair.first.id, pair.second.id));
      const id = isTaken ? null : await this.suggest(pair);
      if (id !== null) {
        suggested.push({ id, pair });
      }
    }
    return suggested;
  }

  /**
   * Checked again where it is written: a pair suggested, remembered or merged meanwhile is left
   * alone. The index on waiting pairs settles a pair someone suggests at the same moment. Answers
   * with the suggestion written, or null.
   */
  private async suggest({ first, second, signals }: IDuplicatePair): Promise<string | null> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const merged = await tx.partner.count({
          where: { id: { in: [first.id, second.id] }, status: EPartnerStatus.Merged },
        });
        const taken = await tx.partnerMergeSuggestion.count({
          where: { AND: [ofPair(first.id, second.id), TAKEN] },
        });
        if (merged > 0 || taken > 0) {
          return null;
        }
        const { id } = await tx.partnerMergeSuggestion.create({
          data: {
            firstPartnerId: first.id,
            secondPartnerId: second.id,
            signals,
            origin: EPartnerMergeSuggestionOrigin.SystemScan,
          },
          select: { id: true },
        });
        return id;
      });
    } catch (error) {
      // Suggested by someone at the same moment, or a partner of the pair deleted meanwhile.
      if (isUniqueViolation(error) || isForeignKeyViolation(error, 'PartnerId')) {
        return null;
      }
      throw error;
    }
  }
}
