import { CashFlowEditButton } from '@/features/cash-flow';
import { DraftEntryActions, EntryOutcomeNotice } from '@/features/journal';
import {
  EntryAmendedNotice,
  EntryAttachAction,
  EntryCorrectionActions,
  EntryRevisionsCard,
} from '@/features/journal-amend';

import type { IEntryDetailSlots } from '@/features/journal-book';

/**
 * What the other flows of FIN-13 add to the page of an entry (plan P6-T01 §4.4): the buttons of
 * UF-1 and UF-2, the notes, "Đính kèm tệp", "Lịch sử sửa", "Sửa chỉ tiêu" of UF-5. Each flow adds
 * its own import and lines here; on a merge conflict keep the lines of both sides.
 */
export const JOURNAL_ENTRY_SLOTS: IEntryDetailSlots = {
  // UF-1: "Sửa", "Xóa", "Ghi sổ" of a draft, and what a save or a posting found.
  // UF-2: "Ghi đảo", "Hủy bút toán", "Sửa" of a posted entry, "Lập lại bút toán đúng".
  actions: [DraftEntryActions, EntryCorrectionActions],
  // UF-2: the cash flow split an amendment dropped.
  banners: [EntryOutcomeNotice, EntryAmendedNotice],
  // UF-2: "Đính kèm tệp" of a posted entry.
  attachmentActions: EntryAttachAction,
  // UF-2: "Lịch sử sửa" and "Xem bản chụp".
  revisions: EntryRevisionsCard,
  // UF-5: "Sửa chỉ tiêu" at the head of the card "Lưu chuyển tiền".
  cashFlowActions: CashFlowEditButton,
};
