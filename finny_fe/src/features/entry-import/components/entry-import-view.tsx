import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { useSessionQuery } from '@/features/auth';
import { hasErrorCode, isApiError, useKeptRead } from '@/lib';
import { Callout } from '@mindra-ui';

import { countOf } from '../format';
import { useEntryImportQuery } from '../hooks';
import { EntryImportEntries } from './entry-import-entries';
import { EntryImportHeader } from './entry-import-header';
import { EntryImportIssues } from './entry-import-issues';
import { EntryImportMissing } from './entry-import-missing';
import styles from './entry-import-view.module.css';
import { EntryPostNotice } from './entry-post-notice';
import { MergedDocuments } from './merged-documents';
import { SkippedDocuments } from './skipped-documents';

import type { IEntryImportDetail } from '@finny/shared';

import type { IEntryPostOutcome, IReadSlots } from '../types';

const FORBIDDEN = 403;

/**
 * What a file made (design 4.17 bước 4): what keeps its drafts from being posted, its entries with
 * their totals, the documents that went into a draft of before, and those left out. A file nothing
 * was taken of says so instead.
 */
const EntryImportScreen = ({ detail }: { detail: IEntryImportDetail }) => {
  const { t } = useTranslation('entryImport');
  const { id, skipped, merged, documentCount, draftCount, payrollMasked } = detail;
  const [outcome, setOutcome] = useState<IEntryPostOutcome | null>(null);
  const isAllSkipped = skipped.length === documentCount;
  const allSkippedText =
    documentCount === 1 ? t('skipped.allOne') : t('skipped.all', countOf(documentCount));
  // Once no draft is left there is nothing more to put right.
  const held = draftCount > 0 ? outcome : null;

  return (
    <div className={styles.screen}>
      <EntryImportHeader detail={detail} onHeld={setOutcome} />
      {held ? <EntryPostNotice draftCount={draftCount} outcome={held} /> : null}
      {detail.hasPayrollImport ? (
        <Callout title={t('detail.hasPayrollImport')} tone="warning" />
      ) : null}
      {draftCount > 0 ? (
        <EntryImportIssues importId={id} isTried={held !== null || detail.postedCount > 0} />
      ) : null}
      {isAllSkipped ? (
        <Callout title={allSkippedText} tone="destructive">
          {t('skipped.allNext')}
        </Callout>
      ) : (
        <EntryImportEntries detail={detail} />
      )}
      {merged.length > 0 ? <MergedDocuments documents={merged} /> : null}
      {skipped.length > 0 ? (
        <SkippedDocuments documents={skipped} hasTotal={!payrollMasked} source={{ importId: id }} />
      ) : null}
    </div>
  );
};

/**
 * The page of one import of entries. An import of another company, or one deleted since, is not
 * found: the backend answers both the same way.
 */
export const EntryImportView = ({
  importId,
  loading,
  forbidden,
  renderError,
}: IReadSlots & { importId: string }) => {
  const { t } = useTranslation('entryImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const { data, failure } = useKeptRead(useEntryImportQuery(importId));

  if (failure) {
    // BAD_REQUEST: the id of the address is not one an import can have.
    const isMissing = hasErrorCode(
      failure.error,
      EApiErrorCode.EntryImportNotFound,
      EApiErrorCode.NotFound,
      EApiErrorCode.BadRequest,
    );
    if (isMissing) {
      return (
        <EntryImportMissing
          back={t('detail.notFound.back')}
          title={t('detail.notFound.title', { company })}
        />
      );
    }
    if (isApiError(failure.error, FORBIDDEN)) return forbidden;
    return renderError(failure);
  }
  return data ? <EntryImportScreen detail={data} /> : loading;
};
