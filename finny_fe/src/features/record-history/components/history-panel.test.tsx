import { useState } from 'react';

import { useInfiniteQuery } from '@tanstack/react-query';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { composeHistoryPage, renderWithProviders } from '@/test-utils';

import { EMPTY_HISTORY_RANGE, HISTORY_PAGES } from '../config';
import { HistoryPanel } from './history-panel';

/** A change of a feature with rows of its own: no `IRecordHistoryEntry`. */
interface IOwnEntry {
  id: string;
  summary: string;
}

const ENTRIES: IOwnEntry[] = [
  { id: '2-0', summary: 'Mã: DT00125 thành DT00125A' },
  { id: '1-0', summary: 'Thêm đối tác' },
];

/** Nothing is left once a day is given. */
const Harness = () => {
  const [range, setRange] = useState(EMPTY_HISTORY_RANGE);
  const query = useInfiniteQuery({
    queryKey: ['own-history', range],
    queryFn: async () => composeHistoryPage(range.from === null ? ENTRIES : []),
    ...HISTORY_PAGES,
  });
  return (
    <HistoryPanel
      isFlush
      emptyInRange="Không tìm thấy kết quả phù hợp"
      formatNote={null}
      onRangeChange={setRange}
      query={query}
      range={range}
      renderEntries={(entries) => (
        <ul>
          {entries.map(({ id, summary }) => (
            <li key={id}>{summary}</li>
          ))}
        </ul>
      )}
    />
  );
};

describe('HistoryPanel', () => {
  it('shows the changes as the feature that owns the record writes them', async () => {
    renderWithProviders(<Harness />, { locale: 'vi' });

    const list = await screen.findByRole('list');
    expect(
      within(list)
        .getAllByRole('listitem')
        .map(({ textContent }) => textContent),
    ).toEqual(ENTRIES.map(({ summary }) => summary));
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByText(/mốc/)).not.toBeInTheDocument();
  });

  it('says that the days leave no change in the words of the screen (FIN-21 UC-03, E1)', async () => {
    renderWithProviders(<Harness />, { locale: 'vi' });
    await screen.findByRole('list');

    await userEvent.type(screen.getByRole('textbox', { name: 'Từ ngày' }), '05/01/2027{Enter}');

    expect(await screen.findByText('Không tìm thấy kết quả phù hợp')).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });
});
