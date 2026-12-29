import type { IEditMisaEntryInput, IMisaEntryRead } from '@finny/shared';

export interface IEditMisaEntryVariables {
  id: string;
  input: IEditMisaEntryInput;
}

/** "Giữ bản đã sửa" or "Lấy theo version gốc" of an entry, as the page read it. */
export interface IMisaEntryChoiceVariables {
  id: string;
  read: IMisaEntryRead;
}
