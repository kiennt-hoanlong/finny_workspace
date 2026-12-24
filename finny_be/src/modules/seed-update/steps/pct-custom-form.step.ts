import { EAuditAction, EAuditObjectType } from '@finny/shared';
import { Prisma } from '@prisma/client';
import { composeVoucherTypeEntry } from '../../voucher-types/voucher-type.errors';
import { ISeedUpdatePlan, ISeedUpdateStep } from '../seed-update-step';

const CODE = 'PCT';
const NOTHING: ISeedUpdatePlan = { changes: [], kept: [], upToDate: [], missing: [] };

const namesField = (values: Prisma.JsonValue | null): boolean =>
  values !== null &&
  typeof values === 'object' &&
  !Array.isArray(values) &&
  'isCustomForm' in values;

/**
 * Whether a person chose the value of the field. The column alone does not say: "Không" is what the
 * seed wrote and what someone may have picked. The seed left no line in the audit log, while a type
 * added by hand has a line with every field, and an edit a line with the fields it changed.
 */
const isSetByUser = async (tx: Prisma.TransactionClient, id: string): Promise<boolean> => {
  const lines = await tx.auditLog.findMany({
    where: { objectType: EAuditObjectType.VoucherType, objectId: id },
    select: { before: true, after: true },
  });
  return lines.some(({ before, after }) => namesField(before) || namesField(after));
};

/** FIN-02 QT-45 c, QT-76 e: the seed loaded "Phiếu chuyển tiền" as if it had a form of Thông tư 99. */
export const pctCustomFormStep: ISeedUpdateStep = {
  name: 'pct-custom-form',
  title: 'Phiếu chuyển tiền (PCT) là mẫu tự thiết kế',
  plan: async (tx) => {
    // As the unique index on the code compares it: at most one row.
    const [type] = await tx.$queryRaw<{ id: string; code: string; isCustomForm: boolean }[]>`
      SELECT "id", "code", "isCustomForm" FROM "voucher_types"
      WHERE upper(btrim("code"::text)) = ${CODE}`;
    if (type === undefined) {
      return { ...NOTHING, missing: [`Loại chứng từ ${CODE}`] };
    }
    const field = `Loại chứng từ ${type.code}, ô Mẫu tự thiết kế`;
    if (type.isCustomForm) {
      return { ...NOTHING, upToDate: [`${field} đã là Có`] };
    }
    if (await isSetByUser(tx, type.id)) {
      return { ...NOTHING, kept: [`${field}: người dùng đã tự đặt là Không (theo nhật ký)`] };
    }
    return {
      ...NOTHING,
      changes: [
        {
          text: `${field}: Không -> Có`,
          write: async (client) => {
            await client.voucherType.update({
              where: { id: type.id },
              data: { isCustomForm: true },
            });
          },
          entry: composeVoucherTypeEntry(
            EAuditAction.Update,
            type.id,
            { isCustomForm: false },
            { isCustomForm: true },
          ),
        },
      ],
    };
  },
};
