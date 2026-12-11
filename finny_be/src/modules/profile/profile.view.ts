import { IMyProfile, IProfileSession } from '@finny/shared';

/** `IProfileSession` before it is written as JSON, where dates become strings. */
export interface IProfileSessionView extends Omit<IProfileSession, 'startedAt' | 'endsBy'> {
  startedAt: Date;
  endsBy: Date;
}

export interface IMyProfileView extends Omit<IMyProfile, 'previousLoginAt' | 'sessions'> {
  previousLoginAt: Date | null;
  sessions: IProfileSessionView[];
}
