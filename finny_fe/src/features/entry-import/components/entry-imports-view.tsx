import { useState } from 'react';

import { useNavigate } from 'react-router';

import { entryImportCheckPath, useAccountingOverviewQuery } from '@/features/journal';
import { isApiError, useKeptRead } from '@/lib';

import { useEntryImportList } from '../use-entry-import-list';
import { EntryImportList } from './entry-import-list';
import { EntryImportsHeader } from './entry-imports-header';
import styles from './entry-imports-view.module.css';
import { ImportEntriesDialog } from './import-entries-dialog';

import type { IAccountingCatchUpRange, IEntryImport, IEntryImportCheckRef } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type { IReadSlots } from '../types';

const FORBIDDEN = 403;

interface IEntryImportsScreenProps {
  catchUp: IAccountingCatchUpRange | null;
  page: IPaginatedResponse<IEntryImport>;
  isStale: boolean;
  onPageChange: (page: number) => void;
}

/** The header, the imports and, once asked for, the dialog that takes a file in. */
const EntryImportsScreen = ({ catchUp, page, isStale, onPageChange }: IEntryImportsScreenProps) => {
  const navigate = useNavigate();
  const [isImporting, setIsImporting] = useState(false);
  // UC 4.17 bước 3: what the file makes is checked on a page of its own before anything is made.
  const openCheck = ({ id }: IEntryImportCheckRef): void => {
    void navigate(entryImportCheckPath(id));
  };

  return (
    <div className={styles.screen}>
      <EntryImportsHeader catchUp={catchUp} onImport={() => setIsImporting(true)} />
      <EntryImportList
        imports={page.items}
        isStale={isStale}
        meta={page.meta}
        onPageChange={onPageChange}
      />
      {isImporting ? (
        <ImportEntriesDialog onChecked={openCheck} onClose={() => setIsImporting(false)} />
      ) : null}
    </div>
  );
};

/**
 * "Bút toán nhập bù" (FIN-13 UC 4.17 bước 1; design 4.17): the files of entries taken in for the
 * months the company catches up on, and the way to take another in. The months come with the
 * figures of the "Kế toán" page, so the page waits for both.
 */
export const EntryImportsView = ({ loading, forbidden, renderError }: IReadSlots) => {
  const { query, setPage } = useEntryImportList();
  const imports = useKeptRead(query);
  const overview = useKeptRead(useAccountingOverviewQuery());

  const failure = imports.failure ?? overview.failure;
  if (failure) {
    if (isApiError(failure.error, FORBIDDEN)) return forbidden;
    const handleRetry = (): void => {
      imports.failure?.onRetry();
      overview.failure?.onRetry();
    };
    return renderError({ ...failure, onRetry: handleRetry });
  }
  if (!imports.data || !overview.data) return loading;

  return (
    <EntryImportsScreen
      catchUp={overview.data.catchUp}
      isStale={query.isPlaceholderData}
      onPageChange={setPage}
      page={imports.data}
    />
  );
};
