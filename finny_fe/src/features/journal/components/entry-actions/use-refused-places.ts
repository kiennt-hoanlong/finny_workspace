import { useLocation } from 'react-router';

import { getIssueField } from '../../issue-field';
import { isEntryOutcomeState } from './post-outcome';

import type { TEntryFieldName } from '../../issue-field';

/** What a refused posting found wrong, by its place on the page of the entry. */
export interface IRefusedPlaces {
  lineNos: number[];
  /** Of "Thông tin chung". */
  fields: TEntryFieldName[];
}

/**
 * The places to mark on the page of an entry whose posting was refused (UC 4.4 6j), from the
 * `location.state` its note reads too: they are marked for as long as the note says why.
 */
export const useRefusedPlaces = (): IRefusedPlaces => {
  const { state } = useLocation();
  const issues = isEntryOutcomeState(state) ? (state.entryOutcome.postResult?.issues ?? []) : [];
  return {
    lineNos: issues.flatMap(({ lineNo }) => lineNo ?? []),
    fields: issues.flatMap((issue) =>
      issue.lineNo === undefined ? (getIssueField(issue) ?? []) : [],
    ),
  };
};
