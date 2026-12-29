import { useState } from 'react';

import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useSearchParams } from 'react-router';

import { renderWithProviders } from '@/test-utils';

import { PartnerPager } from './partner-pager';

import type { IPaginationMeta } from '@finny/shared';

const PAGE_SIZE = 50;

const metaOf = (total: number, page: number): IPaginationMeta => ({
  page,
  limit: PAGE_SIZE,
  total,
  totalPages: Math.ceil(total / PAGE_SIZE),
});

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
  const changePage = (next: number) => {
    onPageChange(next);
    setPage(next);
  };

  return <PartnerPager meta={metaOf(total, page)} onPageChange={changePage} />;
};

const renderPager = (props: Omit<IPagedListProps, 'onPageChange'>) => {
  const onPageChange = vi.fn<(page: number) => void>();
  renderWithProviders(<PagedList {...props} onPageChange={onPageChange} />);
  return onPageChange;
};

const pageBox = (): HTMLElement => screen.getByRole('textbox', { name: 'Page number' });

describe('PartnerPager', () => {
  it('shows nothing for a list of one page', () => {
    renderPager({ total: 30, page: 1 });

    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument();
  });

  it('shows under a list of one page when asked to, with both buttons held', () => {
    renderWithProviders(
      <PartnerPager isAlwaysShown meta={metaOf(30, 1)} onPageChange={vi.fn()} />,
      {
        locale: 'vi',
      },
    );

    const pager = screen.getByRole('navigation', { name: 'Chuyển trang' });
    expect(pager).toHaveTextContent(/^Trước\/ 1 trangTrang 1 \/ 1Sau$/);
    expect(screen.getByRole('textbox', { name: 'Số trang' })).toHaveValue('1');
    ['Trang trước', 'Trang sau'].forEach((name) => {
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-disabled', 'true');
    });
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

  describe('the page box (UC 4.1 step 1)', () => {
    it('goes to the page typed at Enter, and follows the buttons', async () => {
      const onPageChange = renderPager({ total: 180, page: 1 });
      expect(screen.getByText('/ 4 pages')).toBeInTheDocument();

      await userEvent.clear(pageBox());
      await userEvent.type(pageBox(), '3{Enter}');

      expect(onPageChange.mock.calls).toEqual([[3]]);
      expect(pageBox()).toHaveValue('3');
      expect(pageBox()).toHaveFocus();
      await userEvent.click(screen.getByRole('button', { name: 'Next page' }));
      expect(pageBox()).toHaveValue('4');
      expect(onPageChange.mock.calls).toEqual([[3], [4]]);
    });

    it('goes to the page typed once the box is left', async () => {
      const onPageChange = renderPager({ total: 180, page: 1 });

      await userEvent.clear(pageBox());
      await userEvent.type(pageBox(), '2');
      expect(onPageChange).not.toHaveBeenCalled();
      await userEvent.tab();

      expect(onPageChange.mock.calls).toEqual([[2]]);
    });

    it.each([
      { typed: '99', asked: [[4]], shown: '4' },
      { typed: '0', asked: [[1]], shown: '1' },
      { typed: '-x3.', asked: [[3]], shown: '3' },
      { typed: '2', asked: [], shown: '2' },
      { typed: ' ', asked: [], shown: '2' },
    ])('takes $typed for page $shown', async ({ typed, asked, shown }) => {
      const onPageChange = renderPager({ total: 180, page: 2 });

      await userEvent.clear(pageBox());
      await userEvent.type(pageBox(), `${typed}{Enter}`);

      expect(onPageChange.mock.calls).toEqual(asked);
      expect(pageBox()).toHaveValue(shown);
    });

    it('shows the page on screen until the one asked for comes, and asks for that one once', async () => {
      const onPageChange = vi.fn<(page: number) => void>();
      /** The page of the address, which moves later than asked to, or by the Back button. */
      const SlowList = () => {
        const page = Number(useSearchParams()[0].get('page') ?? 1);
        return <PartnerPager meta={metaOf(180, page)} onPageChange={onPageChange} />;
      };
      const { router } = renderWithProviders(<SlowList />);

      await userEvent.clear(pageBox());
      await userEvent.type(pageBox(), '3{Enter}');
      expect(pageBox()).toHaveValue('1');
      expect(screen.getByRole('status')).toHaveTextContent('Page 1 of 4');
      // As a click on a column header does: it leaves the box, for the first page in another order.
      await userEvent.tab();
      await userEvent.click(pageBox());
      await userEvent.tab();
      expect(onPageChange.mock.calls).toEqual([[3]]);

      await act(async () => router.navigate('?page=4'));
      expect(pageBox()).toHaveValue('4');
      expect(screen.getByRole('status')).toHaveTextContent('Page 4 of 4');

      await act(async () => router.navigate(-1));
      expect(pageBox()).toHaveValue('1');
    });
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
