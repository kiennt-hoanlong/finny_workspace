import type { ICreatePartnerBankAccountInput, IUpdatePartnerBankAccountInput } from '@finny/shared';

import type { BREAKPOINT_QUERIES } from '@mindra-ui';

/** What an update mutation takes: the record to change and the fields that change. */
export interface IUpdateVariables<TInput> {
  id: string;
  input: TInput;
}

/** One bank account of a partner: both ids are in its path. */
export interface IPartnerBankAccountRef {
  partnerId: string;
  accountId: string;
}

export interface ICreatePartnerBankAccountVariables {
  partnerId: string;
  input: ICreatePartnerBankAccountInput;
}

export interface IUpdatePartnerBankAccountVariables extends IPartnerBankAccountRef {
  input: IUpdatePartnerBankAccountInput;
}

/**
 * An action of the partner page's title row (design 4.3) besides "Sửa", given by the screen that
 * owns it: "Đổi mã", "Đề xuất gộp", "Ngừng dùng", "Xóa". Its button and its item in the "…" menu
 * lead to `to`, or call `onSelect` (to open a dialog, for instance).
 */
export type TPartnerDetailAction = {
  /** Unique in the row. */
  id: string;
  label: string;
  /**
   * A button of its own from this width up, an item of the "…" menu below it. The design keeps
   * "Ngừng dùng" and "Xóa" as buttons from `tablet`, the others from `desktop`.
   */
  buttonFrom: keyof typeof BREAKPOINT_QUERIES;
  /** Red, as "Xóa" is. */
  isDestructive?: boolean;
} & ({ to: string } | { onSelect: () => void });
