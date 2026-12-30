import { useState } from 'react';

import { EApiErrorCode, EMisaEntryLabel } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useReadFailureText } from '@/features/list-filter';
import { hasErrorCode, isApiError, useIsMounted, useKeptRead } from '@/lib';
import { formatVnNumber, useToast } from '@mindra-ui';

import { useCloseMisaPeriodMutation, useOpenMisaEntriesQuery } from '../use-misa-closing';
import { useMisaErrorText } from '../use-misa-error-text';

import type { IMisaOpenEntry } from '@finny/shared';

const FORBIDDEN = 403;

/** Why nothing was closed. `text`: the second half of a sentence the design splits (4.19, 3a). */
interface IClosingNotice {
  title: string;
  text?: string;
}

interface IMisaClosingFormOptions {
  defaultPeriodId: string;
  /** "01/2027" for the id of a period. */
  monthOf: (periodId: string) => string;
  onClose: () => void;
}

/** Someone has to choose between its two contents first (UC 4.20): it is left open until then. */
const isWaitingForReview = ({ standing }: IMisaOpenEntry): boolean =>
  standing.labels.includes(EMisaEntryLabel.OriginalChanged);

/**
 * The dialog "Chốt version MISA" (UC 4.19): the period, the entries still open in it and which of
 * them to leave open. A mark is kept while the user looks at another period.
 */
export const useMisaClosingForm = ({
  defaultPeriodId,
  monthOf,
  onClose,
}: IMisaClosingFormOptions) => {
  const { t } = useTranslation('misaVersion');
  const { showToast } = useToast();
  const isMounted = useIsMounted();
  const sayError = useMisaErrorText();
  const sayReadFailure = useReadFailureText();
  const [periodId, setPeriodId] = useState(defaultPeriodId);
  const [markedIds, setMarkedIds] = useState<ReadonlySet<string>>(new Set());
  const [notice, setNotice] = useState<IClosingNotice | null>(null);
  const list = useKeptRead(useOpenMisaEntriesQuery(periodId));

  const entries = list.data ?? [];
  const isLeftOpen = (entry: IMisaOpenEntry): boolean =>
    isWaitingForReview(entry) || markedIds.has(entry.id);
  const leftOpenCount = entries.filter(isLeftOpen).length;
  const closedCount = entries.length - leftOpenCount;

  const nothingToClose = { title: t('closing.nothingTitle'), text: t('closing.nothing') };
  const needsReview = { title: t('closing.needsReviewTitle'), text: t('closing.needsReview') };
  const describeFailure = (error: Error): IClosingNotice => {
    if (hasErrorCode(error, EApiErrorCode.MisaClosingNothingToClose)) return nothingToClose;
    if (hasErrorCode(error, EApiErrorCode.MisaEntryNeedsReview)) return needsReview;
    return { title: sayError(error, 'close') };
  };

  const closing = useCloseMisaPeriodMutation({
    onDone: (result) => {
      showToast(
        t('closing.done', {
          period: monthOf(result.periodId),
          closed: formatVnNumber(result.closedCount, 0),
          leftOpen: formatVnNumber(result.leftOpenCount, 0),
        }),
      );
      if (isMounted()) onClose();
    },
    onFailed: (error) => {
      const { title, text } = describeFailure(error);
      if (isMounted()) setNotice({ title, text });
      else {
        const sentence = text ? `${title}. ${text}` : title;
        showToast(t('closing.notDone', { period: monthOf(periodId) }), 'destructive', sentence);
      }
    },
  });

  return {
    periodId,
    /** The read of the list, for what stands in its place until it is there. */
    list,
    entries,
    isLeftOpen,
    closedCount,
    leftOpenCount,
    notice,
    /** Marks the user made, in whatever period: closing the dialog drops them. */
    isDirty: markedIds.size > 0,
    isPending: closing.isPending,
    /** 1a when the right went since the page was read; any other failure as on every screen. */
    describeReadError: (error: unknown): string =>
      isApiError(error, FORBIDDEN) ? sayError(error, 'close') : sayReadFailure(error),
    choosePeriod: (id: string): void => {
      setPeriodId(id);
      setNotice(null);
    },
    toggle: (entry: IMisaOpenEntry): void => {
      // 3b: its box is ticked for good.
      if (isWaitingForReview(entry)) {
        setNotice(needsReview);
        return;
      }
      setNotice(null);
      const next = new Set(markedIds);
      if (!next.delete(entry.id)) next.add(entry.id);
      setMarkedIds(next);
    },
    submit: (): void => {
      if (closedCount === 0) {
        setNotice(nothingToClose);
        return;
      }
      setNotice(null);
      closing.mutate({
        periodId,
        entries: entries.map((entry) => ({
          id: entry.id,
          version: entry.version,
          originalChanges: entry.originalChanges,
          isLeftOpen: isLeftOpen(entry),
        })),
      });
    },
  };
};
