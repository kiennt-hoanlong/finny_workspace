import { ICreatedUser, ITemporaryPasswordIssue, IUserDetail, IUserListItem } from '@finny/shared';

/** The answers of the user routes before they are written as JSON, where dates become strings. */
export interface IUserListItemView extends Omit<
  IUserListItem,
  'lastLoginAt' | 'temporaryPasswordUntil'
> {
  lastLoginAt: Date | null;
  temporaryPasswordUntil: Date | null;
}

export interface IUserTemporaryLockView {
  ip: string;
  lockedAt: Date;
  lockedUntil: Date;
  failedAttempts: number;
}

export interface IUserDetailView extends Omit<
  IUserDetail,
  'lockedAt' | 'lastLoginAt' | 'updatedAt' | 'temporaryLocks'
> {
  temporaryLocks: IUserTemporaryLockView[];
  lockedAt: Date | null;
  lastLoginAt: Date | null;
  updatedAt: Date;
}

export interface ITemporaryPasswordIssueView extends Omit<ITemporaryPasswordIssue, 'validUntil'> {
  validUntil: Date;
}

export interface ICreatedUserView extends Omit<ICreatedUser, 'validUntil'> {
  validUntil: Date;
}
