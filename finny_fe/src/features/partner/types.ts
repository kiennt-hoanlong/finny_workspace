import type {
  IAccountView,
  IAttachPartnerFileInput,
  ICreatePartnerBankAccountInput,
  IPartnerAttachment,
  IPartnerBankAccount,
  IPartnerGroup,
  IPartnerGroupListQuery,
  IUpdatePartnerAttachmentInput,
  IUpdatePartnerBankAccountInput,
  TUpdatePartnerCompanySettingInput,
} from '@finny/shared';
import type { ReactNode } from 'react';

import type { BREAKPOINT_QUERIES } from '@mindra-ui';

export interface IPartnerListErrorProps {
  onRetry: () => void;
  /** Lets the user quote the failed request in a report. */
  requestId?: string;
}

/**
 * What a list of the feature shows in place of its rows. A feature may not import the app's
 * common components, so the page hands them in.
 */
export interface IPartnerListSlots {
  /** Shown while the list loads. */
  loading: ReactNode;
  /** Shown in place of the list when it cannot be loaded. */
  renderError: (props: IPartnerListErrorProps) => ReactNode;
}

/** What an update mutation takes: the record to change and the fields that change. */
export interface IUpdateVariables<TInput> {
  id: string;
  input: TInput;
}

/** Which groups are read: a form offers only the active ones. */
export type TPartnerGroupFilter = Pick<IPartnerGroupListQuery, 'isActive'>;

/** A group as it was read: a delete is refused once the group has changed since. */
export type TPartnerGroupVersion = Pick<IPartnerGroup, 'id' | 'updatedAt'>;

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
 * Why "Mặc định" of an account cannot change (QT-07): an inactive account cannot be the default,
 * and one added is the default anyway when it is the partner's first (b) or when the partner has
 * no default account (e).
 */
export type TDefaultAccountLock = 'inactive' | 'first' | 'noDefault';

/**
 * The write of an account that moves the default flag too (QT-07): done whole or not at all, and
 * named by the sentence of its failure half way, a key of `bank.rolledBack` (UC 4.5, 3h).
 */
export type TDefaultAccountMove = 'save' | 'activate' | 'deactivate' | 'delete';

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
  /**
   * Shown greyed out and does nothing, e.g. "Đổi mã" while a code change waits for approval
   * (UC 4.10, exception 3c). Its button is a disabled `<button>` even when the action has `to`.
   */
  isDisabled?: boolean;
} & ({ to: string } | { onSelect: () => void });

/**
 * What the address of a partner's page asks for besides showing the partner: "Sửa", "Đổi mã", "Ngừng
 * dùng" or "Xóa", each by the name its refusal has in `record.merged` (MSG-CHUNG-05).
 */
export type TPartnerAddressCommand = 'save' | 'changeCode' | 'deactivate' | 'delete';

/** What an item of an account's menu sends at once: "Đặt làm mặc định", or "Dùng lại". */
export type TPartnerBankAccountMenuChange = { isDefault: true } | { isActive: true };

/**
 * What the menu of an account row does (design 4.5): "Sửa", "Ngừng dùng" and "Xóa" open a dialog,
 * the other items send their change at once. Each item shows only to a user who may use it
 * (QT-19 d, e). A merged partner's accounts have no menu, nor do those of a user who may use no
 * item. A desktop has a link for each item instead of the menu (Figma 3450:606034).
 */
export interface IPartnerBankAccountRowActions {
  /** "Sửa" and "Đặt làm mặc định": the Update cell, at an active working company. */
  canUpdate: boolean;
  /** "Ngừng dùng", "Dùng lại" and "Xóa": the Delete cell, at an active working company. */
  canDelete: boolean;
  /**
   * A change from the menu is on its way, until the list is read again after it: the items that
   * send one wait for it, and so do "Sửa" and "Ngừng dùng", whose dialogs save against the row's
   * version.
   */
  isBusy: boolean;
  onEdit: (account: IPartnerBankAccount) => void;
  onChange: (account: IPartnerBankAccount, change: TPartnerBankAccountMenuChange) => void;
  onDeactivate: (account: IPartnerBankAccount) => void;
  onDelete: (account: IPartnerBankAccount) => void;
}

/** A column of links at the end of the accounts on a desktop. `inUse`: "Ngừng dùng" or "Dùng lại". */
export type TPartnerBankAccountLink = 'edit' | 'setDefault' | 'inUse' | 'delete';

/** One file of a partner: both ids are in its path. */
export interface IPartnerAttachmentRef {
  partnerId: string;
  attachmentId: string;
}

/** One merge on the page of either partner that took part in it: both ids are in its path. */
export interface IPartnerMergeRef {
  partnerId: string;
  mergeId: string;
}

/** A field of a partner under its title, unique in its list. */
export interface IPartnerField {
  label: string;
  /** Without one, "—" stands for it. */
  value: ReactNode;
}

export interface IAttachPartnerFileVariables {
  partnerId: string;
  input: IAttachPartnerFileInput;
}

export interface IUpdatePartnerAttachmentVariables extends IPartnerAttachmentRef {
  input: IUpdatePartnerAttachmentInput;
}

/** What a row of "Tệp đính kèm" does besides opening and saving its file (FIN-21 UC-05 to UC-07). */
export interface IPartnerAttachmentRowActions {
  /** "Sửa" and "Gỡ": the Update cell, at an active working company, on a partner not merged. */
  canChange: boolean;
  /** The row being edited: one at a time. */
  editingId: string | null;
  onEdit: (attachment: IPartnerAttachment) => void;
  onEditClose: (attachmentId: string) => void;
  onRemove: (attachment: IPartnerAttachment) => void;
  /** "Đang gắn với N bản ghi". */
  onShowRecords: (attachment: IPartnerAttachment) => void;
}

/** "Lưu" of the dialog "Sửa thiết lập theo pháp nhân" (UC 4.7): the row of one company. */
export interface IUpdatePartnerCompanySettingVariables {
  partnerId: string;
  companyId: string;
  input: TUpdatePartnerCompanySettingInput;
}

/** A "tư cách" of a partner (QT-03): a key of `role`. */
export type TPartnerRole = 'customer' | 'supplier';

/**
 * The account of the journal line a partner is put on: its "Nguồn ngày đến hạn" tells which role
 * the partner is expected to have (QT-33 a), and its code is named to the user.
 */
export type TPartnerLineAccount = Pick<IAccountView, 'code' | 'dueDateSource'>;
