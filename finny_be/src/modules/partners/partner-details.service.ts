import {
  IPartnerAlias,
  IPartnerCodeChangeSummary,
  IPartnerProvenance,
  IPartnerUsage,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { PartnerEntriesService } from '../journal/partner-entries.service';
import {
  composeOldCodes,
  findImportOrigin,
  IMPORT_ORIGIN_SELECT,
  OLD_CODE_SOURCES_SELECT,
} from './partner-details.rules';
import { missingPartnerError } from './partner-errors';
import { LIVE_PARTNER } from './partner-scope';

const USER_REF_SELECT = { id: true, name: true } as const;

const ALIASES_SELECT = {
  aliases: {
    select: {
      id: true,
      name: true,
      source: true,
      createdBy: { select: USER_REF_SELECT },
      createdAt: true,
    },
    // A merge adds several at one moment.
    orderBy: [{ createdAt: 'desc' }, { nameKey: 'asc' }],
  },
} as const satisfies Prisma.PartnerSelect;

const CODE_CHANGES_SELECT = {
  codeChanges: {
    select: {
      id: true,
      oldCode: true,
      newCode: true,
      submittedBy: { select: USER_REF_SELECT },
      submittedAt: true,
      status: true,
    },
    orderBy: { submittedAt: 'desc' },
  },
} as const satisfies Prisma.PartnerSelect;

const PROVENANCE_SELECT = {
  ...IMPORT_ORIGIN_SELECT,
  ...OLD_CODE_SOURCES_SELECT,
} as const satisfies Prisma.PartnerSelect;

/**
 * What the page of a partner and its edit form show or ask besides its fields and its settings
 * (UC 4.2, 4.3).
 */
@Injectable()
export class PartnerDetailsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly entries: PartnerEntriesService,
  ) {}

  async findAliases(id: string): Promise<IPartnerAlias[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id, ...LIVE_PARTNER },
      select: ALIASES_SELECT,
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, id);
    }
    return partner.aliases.map((alias) => ({
      ...alias,
      createdAt: alias.createdAt.toISOString(),
    }));
  }

  async findProvenance(id: string): Promise<IPartnerProvenance> {
    const partner = await this.prisma.partner.findUnique({
      where: { id, ...LIVE_PARTNER },
      select: PROVENANCE_SELECT,
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, id);
    }
    return { importedFrom: findImportOrigin(partner), oldCodes: composeOldCodes(partner) };
  }

  async findUsage(id: string): Promise<IPartnerUsage> {
    const partner = await this.prisma.partner.findUnique({
      where: { id, ...LIVE_PARTNER },
      select: { id: true },
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, id);
    }
    return { hasPostedEntry: await this.entries.hasPostedEntry(this.prisma, id) };
  }

  /** Every request to change its code, whoever sent it and however it ended. */
  async findCodeChanges(id: string): Promise<IPartnerCodeChangeSummary[]> {
    const partner = await this.prisma.partner.findUnique({
      where: { id, ...LIVE_PARTNER },
      select: CODE_CHANGES_SELECT,
    });
    if (!partner) {
      throw await missingPartnerError(this.prisma, id);
    }
    return partner.codeChanges.map((change) => ({
      ...change,
      submittedAt: change.submittedAt.toISOString(),
    }));
  }
}
