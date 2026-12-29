import { EApiErrorCode } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fieldError, fieldsRejected } from '../../common/exceptions/fields-rejected';
import { IAuditContext } from '../../common/interfaces/audit-context.interface';
import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { toStoredOwnershipRatio } from '../../common/rules/ownership-ratio';
import { PrismaService } from '../../database/prisma.service';
import { findTakenCompanyField } from './company.errors';

/** Who saves, as the control notices and the audit log name them. */
export interface IWriter {
  user: IAuthUser;
  actor: string;
  audit: IAuditContext;
}

export const STORED_SELECT = {
  id: true,
  code: true,
  name: true,
  shortName: true,
  taxCode: true,
  address: true,
  parentCompanyId: true,
  ownershipRatio: true,
  currency: true,
  accountingRegime: true,
  chiefAccountantId: true,
  legalRepId: true,
  allowDualRoles: true,
  status: true,
} as const satisfies Prisma.CompanySelect;

export type TStored = Prisma.CompanyGetPayload<{ select: typeof STORED_SELECT }>;

/** A company as the audit log keeps it: the ratio as the text of the stored fraction. */
export const toAuditValues = (company: Partial<TStored>): Record<string, unknown> => ({
  ...company,
  ...('ownershipRatio' in company
    ? { ownershipRatio: company.ownershipRatio?.toString() ?? null }
    : {}),
});

export const toStoredRatio = (percent: string | null): Prisma.Decimal | null =>
  percent === null ? null : toStoredOwnershipRatio(percent);

/**
 * Runs a save of a company. The unique indexes decide between two saves of one code or tax code
 * (QT-12, E01, E02): the one they refuse gets the same answer as when the check before it saw the
 * clash. An edit gives no code: it never changes one.
 */
export const orCompanyTaken = async <T>(
  prisma: PrismaService,
  save: () => Promise<T>,
  { code, taxCode }: { code?: string; taxCode: string | null },
): Promise<T> => {
  try {
    return await save();
  } catch (error) {
    const field = findTakenCompanyField(error);
    if (field === 'code') {
      throw fieldsRejected([
        fieldError('code', EApiErrorCode.CompanyCodeTaken, code ? [code] : []),
      ]);
    }
    if (field === 'taxCode' && taxCode !== null) {
      const holder = await prisma.company.findUnique({
        where: { taxCode },
        select: { code: true },
      });
      throw fieldsRejected([
        fieldError('taxCode', EApiErrorCode.CompanyTaxCodeTaken, holder ? [holder.code] : []),
      ]);
    }
    throw error;
  }
};
