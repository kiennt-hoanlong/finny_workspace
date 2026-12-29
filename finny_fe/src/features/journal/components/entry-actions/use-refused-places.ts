import { EApiErrorCode } from '@finny/shared';

import { getIssueFields } from '../../issue-field';
import { useEntryOutcome } from './use-entry-outcome';

import type { IJournalEntryDetail } from '@finny/shared';

import type { TEntryFieldName } from '../../issue-field';

/** What a refused posting found wrong, by its place on the page of the entry. */
export interface IRefusedPlaces {
  lineNos: number[];
  /** Of "Thông tin chung". */
  fields: TEntryFieldName[];
}

/**
 * The places to mark on the page of an entry whose posting was refused (UC 4.4 6j), from what its
 * note reads too: they are marked for as long as the note says why.
 */
export const useRefusedPlaces = (entry: IJournalEntryDetail): IRefusedPlaces => {
  const postResult = useEntryOutcome(entry)?.postResult;
  const issues = postResult?.issues ?? [];
  // A period locked since the draft was saved is told by its code alone (UC 4.4 3a).
  const ofCode: TEntryFieldName[] =
    postResult?.code === EApiErrorCode.PeriodLocked ? ['postingDate'] : [];
  return {
    lineNos: issues.flatMap(({ lineNo }) => lineNo ?? []),
    fields: [
      ...ofCode,
      ...issues.flatMap((issue) => (issue.lineNo === undefined ? getIssueFields(issue) : [])),
    ],
  };
};
