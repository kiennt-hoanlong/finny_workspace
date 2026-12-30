import { useEffect, useMemo, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import { accountKeys } from '@/features/account';
import { useKeptRead } from '@/lib';

import { NO_ACCOUNT_CHOICES, toAccountInput, withChoice } from './account-choices';
import { composeAccountLines, listRefusedAccounts, withPendingChoices } from './account-lines';
import { useEntryImportReviewQuery, useReadReviewAgain } from './hooks';

import type { ICodedRef, IEntryImportChoices, IEntryImportReview } from '@finny/shared';

import type { TAccountPlace } from './account-choices';

type TMergeChoice = IEntryImportChoices['merges'][number];

/** The drafts that do take rows in: one posted or deleted since it was chosen does not. */
const readMerges = (review: IEntryImportReview | null | undefined): TMergeChoice[] =>
  (review?.duplicates ?? []).flatMap(({ rowNo, mergedInto }) =>
    mergedInto === null ? [] : [{ rowNo, journalEntryId: mergedInto }],
  );

/**
 * What "Màn hình kiểm" holds (UC 4.17 bước 3): the choices made so far, which live no longer than
 * the page, and what the file makes with them. Each choice has the file checked again: one that could
 * not be checked leaves what is on screen, and nothing is made until it is.
 */
export const useEntryCheck = (checkId: string) => {
  const queryClient = useQueryClient();
  const [accounts, setAccounts] = useState(NO_ACCOUNT_CHOICES);
  const [isLookupSaved, setIsLookupSaved] = useState(true);
  const [chosen, setChosen] = useState<TMergeChoice[]>([]);
  const made = useMemo(
    () => ({ ...toAccountInput(accounts), isLookupSaved }),
    [accounts, isLookupSaved],
  );
  const choices = useMemo(() => ({ ...made, merges: chosen }), [made, chosen]);
  const hasChosen = [made.misaAccounts, made.accounts, made.rows, chosen].some(
    (choice) => choice.length > 0,
  );
  const [answered, setAnswered] = useState(choices);
  const query = useEntryImportReviewQuery({ checkId, choices }, answered);
  const readAgain = useReadReviewAgain({ checkId, choices });
  const { data, failure } = useKeptRead(query);
  const review = data?.review;

  /** The answer on screen is to the choices before the last one, which are weighed, or could not be. */
  const isWeighing = query.isBehind;
  const confirmed = readMerges(review);
  const merges = isWeighing ? chosen : confirmed;

  /** What was just chosen is shown at once, and what it comes to once the file is checked again. */
  const accountLines = useMemo(() => {
    const lines = review ? composeAccountLines(review, accounts) : [];
    return isWeighing ? lines.map((line) => withPendingChoices(line, accounts)) : lines;
  }, [review, isWeighing, accounts]);

  const refusedCodes = isWeighing
    ? ''
    : listRefusedAccounts(accountLines, accounts)
        .map(({ code }) => code)
        .join(', ');
  // The list it was chosen from still offers it.
  useEffect(() => {
    if (refusedCodes) void queryClient.invalidateQueries({ queryKey: accountKeys.lists() });
  }, [queryClient, refusedCodes]);

  /** Before each choice: what is on screen stands until the next answer, however long that takes. */
  const keepAnswer = (): void => {
    if (!isWeighing) setAnswered(choices);
  };

  /** 2k. `null`: "Tạo bút toán riêng". */
  const chooseMerge = (rowNo: number, journalEntryId: string | null): void => {
    keepAnswer();
    const others = merges.filter((merge) => merge.rowNo !== rowNo);
    setChosen(journalEntryId === null ? others : [...others, { rowNo, journalEntryId }]);
  };

  return {
    answer: data,
    failure,
    /** After a refusal as out of date: the page then shows what the file makes now. */
    readAgain,
    isWeighing,
    merges,
    chooseMerge,
    accountLines,
    /** Of the accounts chosen that take no line any more; '' when there is none. */
    refusedCodes,
    /** `null`: a row goes where the others of its line go. */
    chooseAccount: (place: TAccountPlace, account: ICodedRef | null): void => {
      keepAnswer();
      setAccounts((before) => withChoice(before, place, account));
    },
    isLookupSaved,
    setIsLookupSaved: (isSaved: boolean): void => {
      keepAnswer();
      setIsLookupSaved(isSaved);
    },
    /** Leaving the page would lose something the user chose. */
    hasChoices: hasChosen || !isLookupSaved,
    /** What "Lập bút toán Nháp" and "Tải tệp lỗi" send: what the page says is what is made. */
    input: {
      checkId,
      choices: { ...made, merges: confirmed },
      duplicatesKey: review?.duplicatesKey,
    },
  };
};

/** `useEntryCheck`, for the parts of the page. */
export type TEntryCheck = ReturnType<typeof useEntryCheck>;
