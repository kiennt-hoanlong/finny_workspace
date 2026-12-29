import type { TPermissionCode } from '@finny/shared';

import type { TAuthUser } from '@/features/auth';

/** What every row of a table over the screens of FIN-01 and FIN-03 says. */
export interface IAppRow {
  name: string;
  /** The files of `src/features` the row is about. */
  files: string[];
  route: string;
  /** The cells of other modules than FIN-02 that the page needs. */
  permissions?: TPermissionCode[];
  /** What else the session says of the user, such as a temporary password. */
  user?: Partial<TAuthUser>;
  /** What the server answers, where the common handlers do not do. */
  serve?: () => void;
}

/** What a screen shows of a read, and what becomes of it when reading it again fails. */
export interface IAppScreen extends IAppRow {
  /** The read the screen shows, by its path after `/api/backend`; two for a page made of two. */
  reads: string[];
  /** A text of what was read, which must stay when reading again fails. */
  shows: string | RegExp;
  /** A failed first read has a place of its own, not the common screen of a failed load. */
  ownFailure?: boolean;
  /** What was read stays on screen even when the server refuses to show it again. */
  isKeptWhenRefused?: boolean;
}

/** The change history of a record: "Lịch sử thay đổi" in a tab, a card or a dialog of its page. */
export interface IAppHistory extends IAppRow {
  /** Its read, by path after `/api/backend`. */
  read: string;
  open: () => Promise<void>;
}

/** A form in a dialog, opened from its page. */
export interface IAppForm extends IAppRow {
  open: () => Promise<void>;
  /** Changes one field of it. */
  change: (form: HTMLElement) => Promise<void>;
}

/** A dialog that reads before its form opens. */
export interface IAppOpener extends IAppRow {
  /** What the dialog reads that its page has not read. */
  reads: string[];
  /** Its page reads them too: once the page is there, the dialog does not wait. */
  isReadByPage?: boolean;
  /** What those reads answer, where they are not among those of FIN-02. */
  answers?: Record<string, object>;
  title: string | RegExp;
  /** The button of what it opens, where that is not "Lưu". */
  submit?: string;
  open: () => Promise<void>;
}

/** A screen that opens forms, one of them saved with the server slow to answer. */
export interface IAppDialogScreen extends IAppRow {
  /** Opens a form of the screen that "Lưu" sends as it is once `change` is done. */
  openFirst: () => Promise<void>;
  change: (form: HTMLElement) => Promise<void>;
  /** What the server answers to that save; `null` for nothing. */
  saved: object | null;
  /** What the screen says of it. Left out where a form that was left is saved without a word. */
  said?: RegExp;
  /** The form of the tables of forms opened meanwhile, on the same screen; without one, the first again. */
  second?: string;
}

/** A form whose save opens another page. */
export interface ILeadsAway extends IAppRow {
  /** Fills the form in, up to the press that saves it. */
  fill: () => Promise<void>;
  /** The press that ends in the other page. */
  save: () => Promise<void>;
  /** The path of that page. */
  lands: string;
  /** The heading of that page it points at. */
  focuses?: string;
}
