import { EApiErrorCode, EAuditObjectType } from '@finny/shared';
import { IReply } from './api';
import { mentionsSchema } from './schemas';

const ISO_INSTANT = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
const at = expect.stringMatching(ISO_INSTANT) as unknown;

/** A record as a refusal names it: its kind, then one or two parts. */
export type TNamedRecord = [kind: EAuditObjectType, name: string, detail?: string];

export const refusalOf = (reply: IReply) => {
  const { code, mentions } = mentionsSchema.parse(reply.body);
  return { status: reply.status, code, mentions };
};

/** MSG-CHUNG-02: someone else saved the record since. */
export const changedBy = ([kind, name, detail = '']: TNamedRecord, who: string, role: string) => ({
  status: 409,
  code: EApiErrorCode.RecordChanged,
  mentions: [kind, name, detail, who, role, at],
});

/** MSG-CHUNG-03: the caller did, in another tab. */
export const changedByYou = ([kind, name, detail = '']: TNamedRecord) => ({
  status: 409,
  code: EApiErrorCode.RecordChangedByYou,
  mentions: [kind, name, detail, at],
});
