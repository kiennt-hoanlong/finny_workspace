import { useState } from 'react';

/** `some` drives the indeterminate header checkbox. */
export type TSelectionState = 'none' | 'some' | 'all';

/** Selected rows of a grid, for the row checkboxes and the "select all" header checkbox. */
export const useRowSelection = (rowIds: string[]) => {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const selectedIds = rowIds.filter((id) => selected.has(id));
  let allState: TSelectionState = 'some';
  if (selectedIds.length === 0) allState = 'none';
  else if (selectedIds.length === rowIds.length) allState = 'all';

  const toggle = (id: string) =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleAll = () => setSelected(allState === 'all' ? new Set() : new Set(rowIds));

  return {
    selectedIds,
    allState,
    isSelected: (id: string) => selected.has(id),
    toggle,
    toggleAll,
    clear: () => setSelected(new Set()),
  };
};
