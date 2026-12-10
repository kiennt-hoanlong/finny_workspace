import {
  EPartnerMergeSuggestionOrigin,
  EPartnerMergeSuggestionStatus,
  EPartnerStatus,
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
import { LIVE_PARTNER } from './partner-scope';

const { Pending, Rejected } = EPartnerMergeSuggestionStatus;

const SCAN_SELECT = {
  ...PARTNER_MATCH_SELECT,
  code: true,
  createdAt: true,
} as const satisfies Prisma.PartnerSelect;

/** The partners a scan pairs: neither merged nor deleted. */
const NOT_MERGED = {
  status: { not: EPartnerStatus.Merged },
  ...LIVE_PARTNER,
} satisfies Prisma.PartnerWhereInput;

/** A pair a person rejected, or an accountant answered "Không phải, tạo mới" for (QT-23 d). */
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
    const partners = await this.prisma.partner.findMany({ where: NOT_MERGED, select: SCAN_SELECT });
    return this.save(findDuplicatePairs(partners), isStopping);
  }

  /** The pairs of one partner, after it was edited. */
  async scanPartner(partnerId: string): Promise<number> {
    const partner = await this.prisma.partner.findFirst({
      where: { id: partnerId, ...NOT_MERGED },
      select: SCAN_SELECT,
    });
    if (!partner) {
      return 0;
    }
    const candidates = await this.prisma.partner.findMany({
      where: { id: { in: await this.findCandidateIds(partner) }, ...NOT_MERGED },
      select: SCAN_SELECT,
    });
    return this.save(
      findDuplicatePairs([partner, ...candidates], partnerId),
      () => false,
      partnerId,
    );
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
  ): Promise<number> {
    if (pairs.length === 0) {
      return 0;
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
    let suggested = 0;
    for (const pair of pairs) {
      if (isStopping()) {
        break;
      }
      if (!takenKeys.has(pairKey(pair.first.id, pair.second.id)) && (await this.suggest(pair))) {
        suggested += 1;
      }
    }
    return suggested;
  }

  /**
   * Checked again where it is written: a pair suggested, remembered or merged meanwhile is left
   * alone. The index on waiting pairs settles a pair someone suggests at the same moment.
   */
  private async suggest({ first, second, signals }: IDuplicatePair): Promise<boolean> {
    try {
      return await this.prisma.serializable(async (tx) => {
        const merged = await tx.partner.count({
          where: { id: { in: [first.id, second.id] }, status: EPartnerStatus.Merged },
        });
        const taken = await tx.partnerMergeSuggestion.count({
          where: { AND: [ofPair(first.id, second.id), TAKEN] },
        });
        if (merged > 0 || taken > 0) {
          return false;
        }
        await tx.partnerMergeSuggestion.create({
          data: {
            firstPartnerId: first.id,
            secondPartnerId: second.id,
            signals,
            origin: EPartnerMergeSuggestionOrigin.SystemScan,
          },
          select: { id: true },
        });
        return true;
      });
    } catch (error) {
      // Suggested by someone at the same moment, or a partner of the pair deleted meanwhile.
      if (isUniqueViolation(error) || isForeignKeyViolation(error, 'PartnerId')) {
        return false;
      }
      throw error;
    }
  }
}
