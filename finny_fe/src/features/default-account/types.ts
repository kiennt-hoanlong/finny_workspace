import type { IUpdateDefaultAccountInput } from '@finny/shared';

export interface IUpdateDefaultAccountVariables {
  id: string;
  input: IUpdateDefaultAccountInput;
}

/** "Ngừng dùng" or "Dùng lại" pressed on a row as it was read. */
export interface IDefaultAccountActionVariables {
  id: string;
  expectedUpdatedAt: string;
}

/** The dialog a press on the list opened: the form, or the question of "Ngừng dùng". */
export type TDefaultAccountDialog =
  { kind: 'add' } | { kind: 'edit'; rowId: string } | { kind: 'deactivate'; rowId: string };
