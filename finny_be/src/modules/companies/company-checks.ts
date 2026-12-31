import { EApiErrorCode, ECompanyRole, ECompanyStatus, IApiFieldError } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { fieldError } from '../../common/exceptions/fields-rejected';
import { calendarDateOfColumn } from '../../common/rules/calendar';
import { displayCompanyName } from '../../common/rules/company-name';
import { isAtOrBelow } from '../../common/rules/tree';
import { findSourcesKeptByNonCashier } from '../cash-sources/cash-source.rules';
import { ACTIVE_USER_WHERE } from '../users/active-user';
import { findDualRoleHolders } from './company.rules';
import { ROLE_HOLDING_SELECT, toRoleHolding } from './company.view';

// The rules of a company form that read the database (UC 4.6). Each takes the transaction of the
// save, so what it checks is what the save writes against (QT-11a).

/** The order of the fields on the form: refusals are listed in it. */
const FIELD_ORDER = [
  'code',
  'name',
  'shortName',
  'taxCode',
  'address',
  'isDualRoleAllowed',
  'evidenceFileId',
  'parentId',
  'ownershipRatio',
  'chiefAccountantId',
  'legalRepresentativeId',
];

export const sortByField = (errors: IApiFieldError[]): IApiFieldError[] =>
  [...errors].sort((a, b) => FIELD_ORDER.indexOf(a.field) - FIELD_ORDER.indexOf(b.field));

/**
 * QT-12 a: no other company has this code, whatever the case; the refusal names the one there is
 * (4b). No unique index says so: codes that differ by their case were stored before the rule. Two
 * saves at once are told apart by the serializable transaction this reads in.
 */
export const checkCodeFree = async (
  tx: Prisma.TransactionClient,
  code: string,
): Promise<IApiFieldError[]> => {
  const [holder] = await tx.$queryRaw<{ code: string }[]>`
    SELECT "code" FROM "companies" WHERE lower("code") = lower(${code}) ORDER BY "code" LIMIT 1`;
  return holder ? [fieldError('code', EApiErrorCode.CompanyCodeTaken, [holder.code])] : [];
};

/** QT-12 b: no other company has this tax code; the refusal names the one that has (4b). */
export const checkTaxCodeFree = async (
  tx: Prisma.TransactionClient,
  taxCode: string,
  companyId: string | null,
): Promise<IApiFieldError[]> => {
  const holder = await tx.company.findFirst({
    where: { taxCode, ...(companyId ? { id: { not: companyId } } : {}) },
    select: { code: true },
  });
  return holder ? [fieldError('taxCode', EApiErrorCode.CompanyTaxCodeTaken, [holder.code])] : [];
};

/**
 * QT-15 b, c: the parent is an active company, neither this one nor one below it (4c). Every
 * company is read, so a concurrent change of another parent collides with this transaction.
 */
export const checkParent = async (
  tx: Prisma.TransactionClient,
  companyId: string | null,
  parentId: string,
): Promise<IApiFieldError[]> => {
  const companies = await tx.company.findMany({
    select: { id: true, parentCompanyId: true, status: true },
  });
  const parentOf = new Map(companies.map(({ id, parentCompanyId }) => [id, parentCompanyId]));
  if (companyId !== null && isAtOrBelow(parentId, companyId, parentOf)) {
    return [fieldError('parentId', EApiErrorCode.CompanyParentCycle)];
  }
  const parent = companies.find(({ id }) => id === parentId);
  return parent?.status === ECompanyStatus.Active
    ? []
    : [fieldError('parentId', EApiErrorCode.CompanyParentRequired)];
};

/** An active user (QT-10 b), or the name of the one who is not; unknown: no name. */
const findInactivePerson = async (
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<{ name: string | null } | null> => {
  if ((await tx.user.count({ where: { id: userId, ...ACTIVE_USER_WHERE } })) > 0) {
    return null;
  }
  const person = await tx.user.findUnique({ where: { id: userId }, select: { name: true } });
  return { name: person?.name ?? null };
};

const lockedError = (field: string, name: string | null): IApiFieldError =>
  fieldError(field, EApiErrorCode.UserLocked, name === null ? [] : [name]);

/** QT-43.7 b: nobody whose record at this company has a last working day is newly chosen. */
const checkNotLeaving = async (
  tx: Prisma.TransactionClient,
  field: string,
  companyId: string,
  userId: string,
): Promise<IApiFieldError[]> => {
  const leaving = await tx.employee.findFirst({
    where: { companyId, userId, resignationDate: { not: null } },
    select: {
      resignationDate: true,
      user: { select: { name: true } },
      company: { select: { name: true, shortName: true } },
    },
  });
  return leaving?.resignationDate
    ? [
        fieldError(field, EApiErrorCode.PersonHasResignation, [
          leaving.user?.name ?? '',
          calendarDateOfColumn(leaving.resignationDate),
          displayCompanyName(leaving.company),
        ]),
      ]
    : [];
};

/**
 * QT-38 f, QT-43.7 b: the legal representative is an active user (S1d) without a last working day at
 * this company. `companyId` is `null` for a new one, which has no records yet.
 */
export const checkLegalRepresentative = async (
  tx: Prisma.TransactionClient,
  companyId: string | null,
  userId: string,
): Promise<IApiFieldError[]> => {
  const inactive = await findInactivePerson(tx, userId);
  if (inactive) {
    return [lockedError('legalRepresentativeId', inactive.name)];
  }
  return companyId === null ? [] : checkNotLeaving(tx, 'legalRepresentativeId', companyId, userId);
};

/**
 * QT-38 b, QT-43.7 b: an active user holding the chief accountant role at this very company (S1b,
 * S1d), without a last working day here.
 */
export const checkChiefAccountant = async (
  tx: Prisma.TransactionClient,
  companyId: string,
  userId: string,
): Promise<IApiFieldError[]> => {
  const inactive = await findInactivePerson(tx, userId);
  if (inactive) {
    return [lockedError('chiefAccountantId', inactive.name)];
  }
  const held = await tx.userCompanyRole.count({
    where: { userId, companyId, role: ECompanyRole.ChiefAccountant },
  });
  if (held > 0) {
    return checkNotLeaving(tx, 'chiefAccountantId', companyId, userId);
  }
  const { name } = await tx.user.findUniqueOrThrow({
    where: { id: userId },
    select: { name: true },
  });
  return [fieldError('chiefAccountantId', EApiErrorCode.ChiefAccountantRoleMissing, [name])];
};

/** S1c, QT-36a b: dual roles are turned off only while nobody holds a pair they allow. */
export const checkNoDualRoleHolders = async (
  tx: Prisma.TransactionClient,
  companyId: string,
): Promise<IApiFieldError[]> => {
  const roles = await tx.userCompanyRole.findMany({
    where: { companyId },
    select: ROLE_HOLDING_SELECT,
  });
  const holders = findDualRoleHolders(roles.map(toRoleHolding));
  return holders.length > 0
    ? [fieldError('isDualRoleAllowed', EApiErrorCode.DualRoleHoldersRemain, holders)]
    : [];
};

/**
 * QT-80 d, FIN-01 QT-36b a: dual roles stay on while an active cash source is kept by someone who
 * holds no cashier role here. One message per source.
 */
export const checkNoAccountantCustodians = async (
  tx: Prisma.TransactionClient,
  companyId: string,
): Promise<IApiFieldError[]> => {
  const sources = await tx.cashSource.findMany({
    where: { companyId, status: 'ACTIVE' },
    select: {
      name: true,
      status: true,
      custodian: { select: { companyRoles: { where: { companyId }, select: { role: true } } } },
    },
    orderBy: { code: 'asc' },
  });
  return findSourcesKeptByNonCashier(
    sources.map(({ name, status, custodian }) => ({
      name,
      status,
      custodianRoles: custodian.companyRoles.map(({ role }) => role),
    })),
  ).map((name) =>
    fieldError('isDualRoleAllowed', EApiErrorCode.DualRoleCustodianNotCashier, [name]),
  );
};
