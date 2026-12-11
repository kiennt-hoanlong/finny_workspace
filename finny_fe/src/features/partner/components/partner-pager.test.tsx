import { useState } from 'react';

import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders } from '@/test-utils';

import { PartnerPager } from './partner-pager';

import type { IPaginationMeta } from '@finny/shared';

const PAGE_SIZE = 50;

interface IPagedListProps {
  /** Rows in the list: 120 make 3 pages. */
  total: number;
  /** The page the list opens on, past the last one if the rows went meanwhile. */
  page: number;
  onPageChange: (page: number) => void;
}

/** A list that moves to the page asked for at once, as the URL of a list page does. */
const PagedList = ({ total, page: firstPage, onPageChange }: IPagedListProps) => {
  const [page, setPage] = useState(firstPage);
  const meta: IPaginationMeta = {
    page,
    limit: PAGE_SIZE,
    total,
    totalPages: Math.ceil(total / PAGE_SIZE),
  };
  const changePage = (next: number) => {
    onPageChange(next);
    setPage(next);
  };

  return <PartnerPager meta={meta} onPageChange={changePage} />;
};

const renderPager = (props: Omit<IPagedListProps, 'onPageChange'>) => {
  const onPageChange = vi.fn<(page: number) => void>();
  renderWithProviders(<PagedList {...props} onPageChange={onPageChange} />);
  return onPageChange;
};

describe('PartnerPager', () => {
  it('shows nothing for a list of one page', () => {
    renderPager({ total: 30, page: 1 });

    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
  });

  it('keeps the focus on "Next page" at the last page, where Enter does nothing', async () => {
    const onPageChange = renderPager({ total: 120, page: 2 });
    const next = screen.getByRole('button', { name: 'Next page' });

    await userEvent.click(next);

    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
    expect(next).toHaveAttribute('aria-disabled', 'true');
    // A browser drops the focus of a button that gets disabled to the page under the user; jsdom
    // does not, so the button is checked to stay enabled.
    expect(next).toBeEnabled();
    expect(next).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onPageChange.mock.calls).toEqual([[3]]);
    expect(screen.getByText('Page 3 of 3')).toBeInTheDocument();
  });

  it('keeps the focus on "Previous page" at the first page, where Enter does nothing', async () => {
    const onPageChange = renderPager({ total: 120, page: 2 });
    const previous = screen.getByRole('button', { name: 'Previous page' });
    expect(previous).not.toHaveAttribute('aria-disabled');

    await userEvent.click(previous);

    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(previous).toHaveAttribute('aria-disabled', 'true');
    expect(previous).toBeEnabled();
    expect(previous).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onPageChange.mock.calls).toEqual([[1]]);
  });

  it('tells a screen reader the page it moved to, the focus staying on the button (WCAG 4.1.3)', async () => {
    renderPager({ total: 120, page: 1 });
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('Page 1 of 3');

    await userEvent.click(screen.getByRole('button', { name: 'Next page' }));

    // The same live region with its text changed: what a screen reader reads out.
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Page 2 of 3');
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveFocus();
  });

  it('leads back to the last page from a page past it', async () => {
    const onPageChange = renderPager({ total: 60, page: 5 });

    expect(screen.getByText('Page 5 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next page' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Previous page' }));

    expect(onPageChange.mock.calls).toEqual([[2]]);
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
  });
});
