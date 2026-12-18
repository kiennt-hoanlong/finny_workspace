import type { IJournalEntryDetail } from '@finny/shared';
import type { ComponentType } from 'react';

/** What every piece another flow plugs into the page of an entry gets: the answer of route 4.3. */
export interface IEntrySlotProps {
  entry: IJournalEntryDetail;
}

/**
 * The places of the page of an entry where the other flows of FIN-13 add their own (plan P6-T01
 * §4.4). Each piece reads `entry.allowedActions` and the permissions itself and renders `null`
 * when it has nothing to offer; it opens its own dialogs. The page is wired in
 * `pages/journal-entry-slots.ts`.
 */
export interface IEntryDetailSlots {
  /** Title row, right after "Nhân bản", in array order: "Sửa", "Hủy bút toán", "Ghi sổ"… */
  actions?: readonly ComponentType<IEntrySlotProps>[];
  /** Under the company line, after the page's own notes. */
  banners?: readonly ComponentType<IEntrySlotProps>[];
  /** Card "Tệp đính kèm", right end of its body: "Đính kèm tệp". */
  attachmentActions?: ComponentType<IEntrySlotProps>;
  /** A card of its own after "Lưu chuyển tiền": "Lịch sử sửa". */
  revisions?: ComponentType<IEntrySlotProps>;
  /** Card "Lưu chuyển tiền", right end of its header: "Sửa chỉ tiêu". */
  cashFlowActions?: ComponentType<IEntrySlotProps>;
}
