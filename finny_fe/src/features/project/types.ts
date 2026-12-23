import type { ISaveProjectInput, ISaveProjectSubItemInput } from '@finny/shared';

export interface IUpdateProjectVariables {
  id: string;
  input: ISaveProjectInput;
}

/** "Đóng dự án", "Dùng lại" (bước 4), as their routes name them. */
export type TProjectStatusAction = 'close' | 'reopen';

export interface ISubItemTarget {
  projectId: string;
  subItemId: string;
}

export interface ICreateSubItemVariables {
  projectId: string;
  input: ISaveProjectSubItemInput;
}

export interface IUpdateSubItemVariables extends ISubItemTarget {
  input: ISaveProjectSubItemInput;
}

/** "Ngừng dùng", "Dùng lại" of a sub item (luồng khai hạng mục con bước 3, 4). */
export type TSubItemStatusAction = 'deactivate' | 'reactivate';
