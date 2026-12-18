import { useState } from 'react';

import { useRowSelection } from '@mindra-ui';

import { BulkAssignDialog } from './bulk-assign-dialog';
import { CashFlowFailure } from './cash-flow-failure';
import { CashFlowFilters } from './cash-flow-filters';
import { CashFlowLinesCard } from './cash-flow-lines-card';
import { EditIndicatorDialog } from './edit-indicator-dialog';
import { ForbiddenDialog } from './forbidden-dialog';

import type { IAccountingOverviewPeriod, ICashFlowLineView, TCashFlowPeriod } from '@finny/shared';
import type { UseQueryResult } from '@tanstack/react-query';

import type { ICashFlowLinePage } from '../types';
import type { ICashFlowScreenSlots } from './cash-flow-failure';

const NO_LINES: ICashFlowLineView[] = [];

interface ICashFlowWorkspaceProps extends ICashFlowScreenSlots {
  periods: readonly IAccountingOverviewPeriod[];
  period: TCashFlowPeriod;
  lines: UseQueryResult<ICashFlowLinePage>;
  /** "Ghi sổ" of FIN-13 at an active company: the ticks, "Sửa chỉ tiêu", "Gán chỉ tiêu" (3b). */
  canPost: boolean;
  isFiltered: boolean;
  onPageChange: (page: number) => void;
  /** A bulk assignment went through: the page starts the ticks over. */
  onAssigned: () => void;
}

/**
 * The filters, the card of lines and the three boxes of "Dòng tiền". The rows ticked live here:
 * the page mounts it again to clear them once they are assigned.
 */
export const CashFlowWorkspace = ({
  periods,
  period,
  lines,
  canPost,
  isFiltered,
  loading,
  renderError,
  onPageChange,
  onAssigned,
}: ICashFlowWorkspaceProps) => {
  const rows = lines.data?.items ?? NO_LINES;
  const selection = useRowSelection(rows.map(({ id }) => id));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isBulkOpen, setIsBulkOpen] = useState(false);
  const [isForbiddenOpen, setIsForbiddenOpen] = useState(false);
  const ticked = rows
    .filter(({ id }) => selection.isSelected(id))
    .map(({ id, version }) => ({ id, version }));

  const showForbidden = (): void => {
    setEditingId(null);
    setIsBulkOpen(false);
    setIsForbiddenOpen(true);
  };
  const handleRetry = (): void => {
    void lines.refetch();
  };

  return (
    <>
      <CashFlowFilters
        period={period}
        periods={periods}
        bulk={
          canPost ? { selectedCount: ticked.length, onOpen: () => setIsBulkOpen(true) } : undefined
        }
      />
      {lines.data ? (
        <CashFlowLinesCard
          isBusy={lines.isPlaceholderData}
          isFiltered={isFiltered}
          onEdit={setEditingId}
          onPageChange={onPageChange}
          page={lines.data}
          period={period}
          selection={canPost ? selection : undefined}
        />
      ) : null}
      {lines.isError && !lines.data ? (
        <CashFlowFailure error={lines.error} onRetry={handleRetry} renderError={renderError} />
      ) : null}
      {lines.isPending ? loading : null}
      <EditIndicatorDialog
        lineId={editingId}
        onClose={() => setEditingId(null)}
        onForbidden={showForbidden}
      />
      <BulkAssignDialog
        items={isBulkOpen ? ticked : null}
        onAssigned={onAssigned}
        onClose={() => setIsBulkOpen(false)}
        onForbidden={showForbidden}
      />
      <ForbiddenDialog isOpen={isForbiddenOpen} onClose={() => setIsForbiddenOpen(false)} />
    </>
  );
};
