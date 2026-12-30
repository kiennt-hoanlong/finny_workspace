import { randomUUID } from 'node:crypto';
import {
  EAuditAction,
  EAuditObjectType,
  EPartnerKind,
  EPartnerSource,
  EPartnerStatus,
  WALK_IN_PARTNER_CODE,
  WALK_IN_PARTNER_NAME,
} from '@finny/shared';
import { Prisma } from '@prisma/client';
import { partnerAuditEntry, toPartnerAuditValues } from '../../partners/partner-audit.service';
import { isPartnerCodeTaken } from '../../partners/partner-codes';
import {
  EMPTY_PLAN,
  ISeedUpdateChange,
  ISeedUpdatePlan,
  ISeedUpdateStep,
} from '../seed-update-step';

/** QT-37 a: every field of the partner, as the log keeps them too. */
const WALK_IN_PARTNER = {
  code: WALK_IN_PARTNER_CODE,
  name: WALK_IN_PARTNER_NAME,
  shortName: null,
  kind: EPartnerKind.Organization,
  isCustomer: true,
  isSupplier: false,
  isForeign: false,
  taxCode: null,
  identityNo: null,
  otherIdentityNos: [],
  address: null,
  phone: null,
  email: null,
  contactName: null,
  receivableCreditDays: null,
  payableCreditDays: null,
  note: null,
  status: EPartnerStatus.Active,
  source: EPartnerSource.Seeded,
  internalCompanyId: null,
  mergedIntoId: null,
};

const composeAddition = (): ISeedUpdateChange => {
  const id = randomUUID();
  return {
    text: `thêm đối tác ${WALK_IN_PARTNER_CODE} ${WALK_IN_PARTNER_NAME}, Tổ chức, Khách hàng, nguồn tạo Nạp sẵn`,
    write: async (tx) => {
      await tx.partner.create({ data: { id, ...WALK_IN_PARTNER } });
    },
    entry: partnerAuditEntry(EAuditAction.Create, EAuditObjectType.Partner, id, {
      after: toPartnerAuditValues({ ...WALK_IN_PARTNER, groups: [] }),
    }),
  };
};

/** A partner someone added, now or once, has the code: it is never given again (QT-01). */
const planTaken = async (tx: Prisma.TransactionClient): Promise<ISeedUpdatePlan> => {
  const holder = await tx.partner.findFirst({
    where: { code: WALK_IN_PARTNER_CODE, deletedAt: null },
    select: { name: true },
  });
  const why = holder
    ? `đã có đối tác người dùng tự thêm, tên "${holder.name}", giữ nguyên mọi ô`
    : 'mã đã dùng cho một đối tác đã xóa hoặc đã đổi mã nên không thêm được';
  return {
    ...EMPTY_PLAN,
    kept: [`Đối tác ${WALK_IN_PARTNER_CODE}: ${why}. Báo đội phát triển`],
  };
};

/**
 * FIN-03 QT-37: "Khách lẻ", the one partner that comes with Finny, for the sales to buyers nobody
 * names. Told by its source, so that one renamed or stopped since is not added a second time.
 */
export const walkInPartnerStep: ISeedUpdateStep = {
  name: 'walk-in-partner',
  title: 'Đối tác dùng chung Khách lẻ có trong danh bạ',
  plan: async (tx) => {
    const seeded = await tx.partner.findFirst({
      where: { source: EPartnerSource.Seeded },
      select: { code: true, name: true },
    });
    if (seeded !== null) {
      return { ...EMPTY_PLAN, upToDate: [`Đối tác ${seeded.code} ${seeded.name} đã có`] };
    }
    if (await isPartnerCodeTaken(tx, WALK_IN_PARTNER_CODE)) {
      return planTaken(tx);
    }
    return { ...EMPTY_PLAN, changes: [composeAddition()] };
  },
};
