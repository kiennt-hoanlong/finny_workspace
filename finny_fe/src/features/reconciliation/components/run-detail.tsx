import { EReconciliationRunKind } from '@finny/shared';

import { RecalculationLinesCard } from './recalculation-lines-card';
import { RecalculationRunCard } from './recalculation-run-card';
import { ResolveCard } from './resolve-card';
import { RunDiscrepanciesCard } from './run-discrepancies-card';
import { toErrorStateProps } from './screen-states';

import type { useRunDetail } from '../use-run-detail';
import type { IScreenStates } from './screen-states';

interface IRunDetailProps extends IScreenStates {
  detail: ReturnType<typeof useRunDetail>;
  /** `line` of the URL; without it the first line is the one chosen. */
  lineId: string | null;
  isStarting: boolean;
  onSelectLine: (lineId: string) => void;
  onLinePageChange: (page: number) => void;
  onRecalculate: (note: string) => void;
}

/**
 * What shows under the runs for the run chosen. A recalculation: its card and the lines it closed
 * or still finds (Figma 747:53914, 1475:297107). Any other run with lines: their table, then the
 * card of the line chosen (Figma 736:356150). A run without lines shows nothing more (Figma
 * 745:27015).
 */
export const RunDetail = ({
  detail,
  lineId,
  isStarting,
  loading,
  renderError,
  onSelectLine,
  onLinePageChange,
  onRecalculate,
}: IRunDetailProps) => {
  const { run, lines } = detail;
  if (detail.isPending) return loading;
  if (!run || !lines) {
    return detail.error ? renderError(toErrorStateProps(detail.error, detail.refetch)) : null;
  }

  if (run.kind === EReconciliationRunKind.Recalculation) {
    return (
      <>
        <RecalculationRunCard run={run} />
        {lines.items.length > 0 ? (
          <RecalculationLinesCard
            isClosedList={detail.showsClosed}
            lines={lines}
            onPageChange={onLinePageChange}
            run={run}
          />
        ) : null}
      </>
    );
  }

  const line = lines.items.find(({ id }) => id === lineId) ?? lines.items[0];
  if (!line) return null;

  return (
    <>
      <RunDiscrepanciesCard
        lines={lines}
        onPageChange={onLinePageChange}
        onSelect={onSelectLine}
        run={run}
        selectedLineId={line.id}
      />
      <ResolveCard
        discrepancyId={line.id}
        isStarting={isStarting}
        onRecalculate={onRecalculate}
        result={line}
        subject={line}
      />
    </>
  );
};
