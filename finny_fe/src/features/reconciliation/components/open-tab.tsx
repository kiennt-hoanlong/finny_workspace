import { useOpenDiscrepanciesQuery } from '../hooks';
import { useReconciliationParams } from '../use-reconciliation-params';
import { OpenDiscrepanciesCard } from './open-discrepancies-card';
import { ResolveCard } from './resolve-card';
import { ScreenCallout } from './screen-callout';
import { toErrorStateProps } from './screen-states';

import type { TRecalculation } from '../use-recalculation';
import type { IScreenStates } from './screen-states';

interface IOpenTabProps extends IScreenStates {
  recalculation: TRecalculation;
}

/**
 * The tab "Dòng chưa xử lý" (Figma 745:26818): the balances that still differ, then the card of
 * the row chosen. Without `line` in the URL the first row is the one chosen.
 */
export const OpenTab = ({ loading, renderError, recalculation }: IOpenTabProps) => {
  const [{ openPage, line }, setParams] = useReconciliationParams();
  const query = useOpenDiscrepanciesQuery({ page: openPage });

  if (query.isPending) return loading;
  if (query.isError) {
    const retry = (): void => {
      void query.refetch();
    };
    return renderError(toErrorStateProps(query.error, retry));
  }

  const { items, meta } = query.data;
  const group = items.find(({ discrepancyId }) => discrepancyId === line) ?? items[0];

  return (
    <>
      <ScreenCallout recalculation={recalculation} />
      <OpenDiscrepanciesCard
        groups={items}
        isBusy={query.isFetching}
        meta={meta}
        selectedId={group?.discrepancyId}
        onPageChange={(page) => {
          void setParams({ openPage: page, line: null });
        }}
        onSelect={(discrepancyId) => {
          void setParams({ line: discrepancyId });
        }}
      />
      {group ? (
        <ResolveCard
          discrepancyId={group.discrepancyId}
          isStarting={recalculation.isStarting}
          onRecalculate={recalculation.ask}
          subject={group}
        />
      ) : null}
    </>
  );
};
