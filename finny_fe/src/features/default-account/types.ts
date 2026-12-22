import type { IDefaultAccountInput } from '@finny/shared';

export interface IUpdateDefaultAccountVariables {
  id: string;
  input: IDefaultAccountInput;
}

/** The dialog a press on the list opened: the form, or the question of "Ngừng dùng". */
export type TDefaultAccountDialog =
  { kind: 'add' } | { kind: 'edit'; rowId: string } | { kind: 'deactivate'; rowId: string };
