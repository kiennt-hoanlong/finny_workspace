import {
  EPartnerCodeChangeStatus,
  EPartnerImportRowResult,
  EPartnerSource,
  IPartnerAlias,
  IPartnerCodeChangeSummary,
  IPartnerProvenance,
} from '@finny/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { composeOldCodes, nameImport } from './partner-details.rules';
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
  code: true,
  source: true,
  codeChanges: {
    where: { status: EPartnerCodeChangeStatus.Approved },
    select: { id: true, oldCode: true },
    orderBy: { submittedAt: 'desc' },
  },
  mergedFrom: { select: { id: true, code: true, name: true }, orderBy: { code: 'asc' } },
  // Of the rows that name it, the one that added it: a row it was chosen for is skipped.
  importRows: {
    where: { result: EPartnerImportRowResult.Imported },
    select: {
      import: { select: { id: true, fileName: true, externalSystem: true, createdAt: true } },
    },
    take: 1,
  },
} as const satisfies Prisma.PartnerSelect;

/** The sections of the page of a partner that hold neither its fields nor its settings (UC 4.3). */
@Injectable()
export class PartnerDetailsService {
  constructor(private readonly prisma: PrismaService) {}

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
    const origin = partner.importRows[0]?.import;
    return {
      importedFrom:
        origin && partner.source === EPartnerSource.Excel
          ? { id: origin.id, name: nameImport(origin), createdAt: origin.createdAt.toISOString() }
          : null,
      oldCodes: composeOldCodes(partner),
    };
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
