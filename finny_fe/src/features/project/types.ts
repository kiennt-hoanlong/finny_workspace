import type {
  ISaveProjectSubItemInput,
  IUpdateProjectInput,
  IUpdateProjectSubItemInput,
} from '@finny/shared';

export interface IUpdateProjectVariables {
  id: string;
  input: IUpdateProjectInput;
}

/** `expectedUpdatedAt`: the `updatedAt` of the row the press was made on. */
export interface IDeleteProjectVariables {
  id: string;
  expectedUpdatedAt: string;
}

/** "Đóng dự án", "Dùng lại" (bước 4), as their routes name them. */
export type TProjectStatusAction = 'close' | 'reopen';

export interface IProjectStatusVariables extends IDeleteProjectVariables {
  action: TProjectStatusAction;
}

export interface ISubItemTarget {
  projectId: string;
  subItemId: string;
}

export interface ICreateSubItemVariables {
  projectId: string;
  input: ISaveProjectSubItemInput;
}

export interface IUpdateSubItemVariables extends ISubItemTarget {
  input: IUpdateProjectSubItemInput;
}

export interface IDeleteSubItemVariables extends ISubItemTarget {
  expectedUpdatedAt: string;
}

/** "Ngừng dùng", "Dùng lại" of a sub item (luồng khai hạng mục con bước 3, 4). */
export type TSubItemStatusAction = 'deactivate' | 'reactivate';

export interface ISubItemStatusVariables extends IDeleteSubItemVariables {
  action: TSubItemStatusAction;
}
