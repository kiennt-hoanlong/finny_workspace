import { useMemo, useState } from 'react';

import { useKeptRead } from '@/lib';

import { useEntryImportReviewQuery } from './hooks';

import type { IEntryImportChoices, IEntryImportReview } from '@finny/shared';

type TMergeChoice = IEntryImportChoices['merges'][number];

/**
 * "Tài khoản trong tệp" is not on the page yet: BA is still to say which accounts it lists and how
 * a choice is made for one row (1426-q1, 1426-q2). No account is chosen until then, so a document
 * that waits for one is left out, as 2j says of one left without a choice.
 */
const NO_ACCOUNT_CHOICES: Omit<IEntryImportChoices, 'merges'> = {
  misaAccounts: [],
  accounts: [],
  rows: [],
  unsavedMisaAccounts: [],
};

/** The drafts that do take rows in: one posted or deleted since it was chosen does not. */
const readMerges = (review: IEntryImportReview | null | undefined): TMergeChoice[] =>
  (review?.duplicates ?? []).flatMap(({ rowNo, mergedInto }) =>
    mergedInto === null ? [] : [{ rowNo, journalEntryId: mergedInto }],
  );

/**
 * What "Màn hình kiểm" holds (UC 4.17 bước 3): the choices made so far, which live no longer than
 * the page, and what the file makes with them. Each choice has the file checked again.
 */
export const useEntryCheck = (checkId: string) => {
  const [chosen, setChosen] = useState<TMergeChoice[]>([]);
  const choices = useMemo(() => ({ ...NO_ACCOUNT_CHOICES, merges: chosen }), [chosen]);
  const query = useEntryImportReviewQuery({ checkId, choices });
  const { data, failure, retry } = useKeptRead(query);

  /** The answer on screen is to the choices before the last one. */
  const isWeighing = query.isPlaceholderData;
  const confirmed = readMerges(data?.review);
  const merges = isWeighing ? chosen : confirmed;

  /** 2k. `null`: "Tạo bút toán riêng". */
  const chooseMerge = (rowNo: number, journalEntryId: string | null): void => {
    const others = merges.filter((merge) => merge.rowNo !== rowNo);
    setChosen(journalEntryId === null ? others : [...others, { rowNo, journalEntryId }]);
  };

  return {
    answer: data,
    failure,
    retry,
    isWeighing,
    merges,
    chooseMerge,
    /** What "Lập bút toán Nháp" and "Tải tệp lỗi" send: what the page says is what is made. */
    input: { checkId, choices: { ...NO_ACCOUNT_CHOICES, merges: confirmed } },
  };
};

/** `useEntryCheck`, for the parts of the page. */
export type TEntryCheck = ReturnType<typeof useEntryCheck>;
