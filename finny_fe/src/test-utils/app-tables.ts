import type { TPermissionCode } from '@finny/shared';

/** What every row of a table over the screens of FIN-01 and FIN-03 says. */
export interface IAppRow {
  name: string;
  /** The files of `src/features` the row is about. */
  files: string[];
  route: string;
  /** The cells of other modules than FIN-02 that the page needs. */
  permissions?: TPermissionCode[];
  /** What the server answers, where the common handlers do not do. */
  serve?: () => void;
}

/** A form in a dialog, opened from its page. */
export interface IAppForm extends IAppRow {
  open: () => Promise<void>;
  /** Changes one field of it. */
  change: (form: HTMLElement) => Promise<void>;
}

/** A form whose save opens another page. */
export interface ILeadsAway extends IAppRow {
  /** Fills the form in, up to the press that saves it. */
  fill: () => Promise<void>;
  /** The press that ends in the other page. */
  save: () => Promise<void>;
  /** The path of that page. */
  lands: string;
}
