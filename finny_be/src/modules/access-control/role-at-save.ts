import {
  EApprovalRequestStatus,
  EAuditAction,
  EAuditObjectType,
  ECompanyRole,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { ILastChange } from '../audit-log/audit-log.service';
import { composeAssignmentKeys } from '../audit-log/user-history.rules';
import {
  CEO_ALONE,
  findSaveRight,
  findLeadingObjects,
  isGroupChange,
  needsRightAtRoot,
  readCellBefore,
  readRolesBefore,
  ROLES_IN_ORDER,
  TSaveRight,
} from './role-at-save.rules';

type TClient = Prisma.TransactionClient;

/** The oldest line of each group, of lines in the order they were written. */
const keepOldest = <T>(lines: readonly T[], keyOf: (line: T) => string): Map<string, T> => {
  const oldest = new Map<string, T>();
  lines.forEach((line) => {
    const key = keyOf(line);
    if (!oldest.has(key)) oldest.set(key, line);
  });
  return oldest;
};

/** A CEO who confirms or rejects a request writes the record's line in the same operation. */
const isDecision = async (tx: TClient, { traceId, actorId }: ILastChange): Promise<boolean> => {
  if (traceId === null) {
    return false;
  }
  const { Approved, Rejected } = EApprovalRequestStatus;
  const decision = await tx.auditLog.findFirst({
    where: {
      traceId,
      actorId,
      objectType: EAuditObjectType.ApprovalRequest,
      OR: [Approved, Rejected].map((status) => ({ after: { path: ['status'], equals: status } })),
    },
    select: { seq: true },
  });
  return decision !== null;
};

/** An own account changes with the shared one above it, whose line names no company. */
const followsShared = async (
  tx: TClient,
  { objectType, traceId, actorId }: ILastChange,
): Promise<boolean> => {
  if (objectType !== EAuditObjectType.Account || traceId === null) {
    return false;
  }
  const shared = await tx.auditLog.findFirst({
    where: { traceId, actorId, objectType, companyId: null },
    select: { seq: true },
  });
  return shared !== null;
};

const findAllCompanyIds = async (tx: TClient): Promise<string[]> =>
  (await tx.company.findMany({ select: { id: true } })).map(({ id }) => id);

/** Hoàn Long, the only company without a parent. */
const findRootCompanyIds = async (tx: TClient): Promise<string[]> =>
  (await tx.company.findMany({ where: { parentCompanyId: null }, select: { id: true } })).map(
    ({ id }) => id,
  );

/**
 * The line whose right counts: that of the record it moved with, or the line itself. `null` when the
 * first period of a company moved and the line of the fiscal year is not there.
 */
const findLeadingLine = async (tx: TClient, line: ILastChange): Promise<ILastChange | null> => {
  const { traceId, actorId } = line;
  const leading = findLeadingObjects(line);
  if (leading.length === 0) {
    return line;
  }
  const found =
    traceId === null
      ? null
      : await tx.auditLog.findFirst({
          where: { traceId, actorId, objectType: { in: [...leading] } },
          select: {
            action: true,
            module: true,
            objectType: true,
            objectId: true,
            companyId: true,
            before: true,
            after: true,
          },
        });
  if (found) {
    return { ...line, ...found };
  }
  return line.objectType === EAuditObjectType.Company ? null : line;
};

/**
 * The companies whose roles count: that of the line, where its author worked; every one when the
 * line does not say where that was. An attachment rule is set for any company from any other.
 */
const findCompanyIds = async (tx: TClient, line: ILastChange): Promise<string[]> => {
  const { companyId, objectType } = line;
  if (isGroupChange(line)) {
    return findRootCompanyIds(tx);
  }
  // The head of HR, or the CEO, who decides may be of another company (FIN-01 QT-44.5 d).
  if (objectType === EAuditObjectType.PayrollAccountRequest) {
    return findAllCompanyIds(tx);
  }
  const isShared = companyId === null || (await followsShared(tx, line));
  if (!isShared && objectType !== EAuditObjectType.VoucherAttachmentRule) {
    return [companyId];
  }
  return isShared && needsRightAtRoot(line) ? findRootCompanyIds(tx) : findAllCompanyIds(tx);
};

/**
 * The roles the person held at any of the companies when line `seq` was written: those held now,
 * with every assignment and removal logged since undone. `null` when a line does not tell.
 */
const findRolesThen = async (
  tx: TClient,
  { userId, seq, companyIds }: { userId: string; seq: number; companyIds: string[] },
): Promise<Set<ECompanyRole> | null> => {
  const [held, lines] = await Promise.all([
    tx.userCompanyRole.findMany({
      where: { userId, companyId: { in: companyIds } },
      select: { companyId: true, role: true },
    }),
    tx.auditLog.findMany({
      where: {
        objectType: EAuditObjectType.UserCompanyRole,
        // Not the refused attempts, which are logged under the same keys and changed nothing.
        action: { in: [EAuditAction.Create, EAuditAction.Delete] },
        // By whole keys, which the index finds.
        objectId: { in: composeAssignmentKeys(userId, companyIds) },
        seq: { gt: seq },
      },
      orderBy: { seq: 'asc' },
      select: { companyId: true, before: true, after: true },
    }),
  ]);
  const changes = keepOldest(lines, ({ companyId }) => companyId ?? '');
  const then = new Set(held.filter((row) => !changes.has(row.companyId)).map(({ role }) => role));
  for (const change of changes.values()) {
    const before = readRolesBefore(change);
    if (before === null) {
      return null;
    }
    before.forEach((role) => then.add(role));
  }
  return then;
};

/** The roles that had the right when line `seq` was written, from the matrix and its log. */
const findRolesWithRight = async (
  tx: TClient,
  right: TSaveRight,
  seq: number,
): Promise<Set<ECompanyRole>> => {
  if (typeof right !== 'string') {
    return new Set(right);
  }
  const keyOf = (one: ECompanyRole): string => `${one}:${right}`;
  const [cells, lines] = await Promise.all([
    tx.rolePermission.findMany({ where: { permissionCode: right }, select: { role: true } }),
    tx.auditLog.findMany({
      where: {
        objectType: EAuditObjectType.RolePermission,
        objectId: { in: ROLES_IN_ORDER.map(keyOf) },
        seq: { gt: seq },
      },
      orderBy: { seq: 'asc' },
      select: { objectId: true, before: true },
    }),
  ]);
  const changes = keepOldest(lines, ({ objectId }) => objectId ?? '');
  const isOnNow = new Set<ECompanyRole>(cells.map((cell) => cell.role));
  return new Set(
    ROLES_IN_ORDER.filter((one) => {
      const change = changes.get(keyOf(one));
      return change ? readCellBefore(change.before) === true : isOnNow.has(one);
    }),
  );
};

/**
 * The role a logged change was made by, as it was at that moment (FIN-01 mục 6 dòng 7, 23): of the
 * roles the person held, the first in the order of QT-24 a that gave them the right to do it. The
 * log keeps no role, so what was assigned, removed or switched since is undone. `null` when no role is found: nothing is guessed.
 */
export const findRoleAtSave = async (
  tx: TClient,
  line: ILastChange,
): Promise<ECompanyRole | null> => {
  const { actorId, seq } = line;
  if (actorId === null) {
    return null;
  }
  const isDecided = await isDecision(tx, line);
  const leading = isDecided ? line : await findLeadingLine(tx, line);
  const right = isDecided ? CEO_ALONE : leading && findSaveRight(leading);
  if (leading === null || right === null) {
    return null;
  }
  // The CEO who decides may stand in for the one of the company (FIN-21 UC 4.9).
  const companyIds = isDecided ? await findAllCompanyIds(tx) : await findCompanyIds(tx, leading);
  const [held, granting] = await Promise.all([
    findRolesThen(tx, { userId: actorId, seq, companyIds }),
    findRolesWithRight(tx, right, seq),
  ]);
  return ROLES_IN_ORDER.find((role) => held?.has(role) && granting.has(role)) ?? null;
};
