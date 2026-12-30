import { EPartnerCodeChangeStatus } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Link, Route, Routes } from 'react-router';

import {
  partnerCodeChangeSummaryFixtures,
  renderWithProviders,
  server,
  stubViewportWidth,
} from '@/test-utils';

import { getPartnerCodeChangeHash } from '../config';
import { PartnerCodeChangeListCard } from './partner-code-change-list-card';

import type { IPartnerCodeChangeSummary } from '@finny/shared';

const PARTNER = '/catalogs/partners/pt-1';
const TITLE = 'Yêu cầu đổi mã';

const serveChanges = (
  changes: IPartnerCodeChangeSummary[] = partnerCodeChangeSummaryFixtures,
): void => {
  server.use(http.get('*/partners/:id/code-changes', () => HttpResponse.json(changes)));
};

/** The card on the page of the partner, with an old code that points at the request behind it. */
const renderCard = (hash = '') =>
  renderWithProviders(
    <Routes>
      <Route
        path="catalogs/partners/pt-1"
        element={
          <>
            <Link to={{ hash: getPartnerCodeChangeHash('pcc-20') }}>Mã cũ DT00126</Link>
            <PartnerCodeChangeListCard partnerId="pt-1" />
          </>
        }
      />
      <Route element={<p>request</p>} path="catalogs/partners/code-changes/:id" />
    </Routes>,
    { route: `${PARTNER}${hash}`, locale: 'vi' },
  );

const scrollIntoView = vi.fn();

beforeEach(() => {
  stubViewportWidth(1440);
  scrollIntoView.mockClear();
  Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PartnerCodeChangeListCard (UC 4.3 step 1, design 4.3)', () => {
  it('lists the requests to change the code, newest first', async () => {
    serveChanges();
    renderCard();

    const card = await screen.findByRole('region', { name: TITLE });
    expect(
      within(card)
        .getAllByRole('row')
        .map((row) => [...row.children].map(({ textContent }) => textContent)),
    ).toEqual([
      ['Mã cũ', 'Mã mới', 'Người gửi', 'Ngày gửi', 'Trạng thái'],
      ['DT00125', 'DT00200', 'Kế toán viên', '14/01/2027 09:00', 'Chờ duyệt'],
      ['DT00126', 'DT00125', 'Kế toán trưởng', '10/01/2027 11:30', 'Đã duyệt'],
    ]);
  });

  it('says how a request ended', async () => {
    const [change] = partnerCodeChangeSummaryFixtures;
    if (!change) throw new Error('The fixture has a request');
    serveChanges([
      { ...change, id: 'pcc-23', status: EPartnerCodeChangeStatus.Rejected },
      { ...change, id: 'pcc-22', status: EPartnerCodeChangeStatus.Withdrawn },
    ]);
    renderCard();

    expect(await screen.findByRole('cell', { name: 'Từ chối' })).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: 'Đã rút' })).toBeInTheDocument();
  });

  it.each([
    [1440, async () => userEvent.click(await screen.findByRole('cell', { name: 'DT00200' }))],
    [1440, async () => userEvent.click(await screen.findByRole('link', { name: 'DT00125' }))],
    [
      375,
      async () =>
        userEvent.click(await screen.findByRole('link', { name: 'DT00125 thành DT00200' })),
    ],
  ])('opens the request pressed, at %i px, one step of the history', async (width, press) => {
    stubViewportWidth(width);
    serveChanges();
    const { router } = renderCard();
    const visits: string[] = [];
    router.subscribe(({ location }) => visits.push(location.pathname));

    await press();

    expect(await screen.findByText('request')).toBeInTheDocument();
    expect(new Set(visits)).toEqual(new Set(['/catalogs/partners/code-changes/pcc-21']));
    await act(async () => router.navigate(-1));
    expect(router.state.location.pathname).toBe(PARTNER);
  });

  it('gives each request two lines on a phone', async () => {
    stubViewportWidth(375);
    serveChanges();
    renderCard();

    const card = await screen.findByRole('region', { name: TITLE });
    expect(
      within(card)
        .getAllByRole('listitem')
        .map((item) => [...item.children].map(({ textContent }) => textContent)),
    ).toEqual([
      ['DT00125 thành DT00200', 'Chờ duyệt · Kế toán viên · 14/01/2027 09:00'],
      ['DT00126 thành DT00125', 'Đã duyệt · Kế toán trưởng · 10/01/2027 11:30'],
    ]);
  });

  it('is not there while the requests are read, nor for a code nobody asked to change', async () => {
    serveChanges([]);
    const { queryClient } = renderCard();

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('says why the requests could not be read, and goes when it turns out there is none', async () => {
    serveChanges([]);
    server.use(http.get('*/partners/:id/code-changes', () => HttpResponse.error(), { once: true }));
    renderCard();

    const card = await screen.findByRole('region', { name: TITLE });
    expect(within(card).getByRole('alert')).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    await userEvent.click(within(card).getByRole('button', { name: 'Tải lại' }));

    await waitFor(() => expect(card).not.toBeInTheDocument());
  });
});

describe('an old code that leads to its request (UC 4.3 step 1)', () => {
  it.each([
    [1440, 'DT00126', 'row'],
    [375, 'DT00126 thành DT00125', 'listitem'],
  ] as const)(
    'marks the request and puts the reader there, at %i px',
    async (width, name, role) => {
      stubViewportWidth(width);
      serveChanges();
      renderCard();
      const link = await screen.findByRole('link', { name });
      expect(link.closest('[aria-current]')).toBeNull();

      await userEvent.click(screen.getByRole('link', { name: 'Mã cũ DT00126' }));

      expect(link).toHaveFocus();
      expect(scrollIntoView).toHaveBeenCalledTimes(1);
      const marked = screen
        .getAllByRole(role)
        .filter((element) => element.getAttribute('aria-current') === 'true');
      expect(marked).toHaveLength(1);
      expect(marked[0]).toContainElement(link);
    },
  );

  it('leads there again when pressed again', async () => {
    serveChanges();
    renderCard();
    const oldCode = await screen.findByRole('link', { name: 'Mã cũ DT00126' });
    await screen.findByRole('table');

    await userEvent.click(oldCode);
    await userEvent.click(oldCode);

    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('link', { name: 'DT00126' })).toHaveFocus();
  });

  it('leaves the reader where they are when the grid turns into items', async () => {
    serveChanges();
    const { queryClient } = renderCard();
    await screen.findByRole('table');
    const oldCode = screen.getByRole('link', { name: 'Mã cũ DT00126' });
    await userEvent.click(oldCode);
    act(() => oldCode.focus());

    // The window has narrowed by the time the card shows what was read again.
    stubViewportWidth(375);
    serveChanges(partnerCodeChangeSummaryFixtures.slice(-1));
    await act(async () => queryClient.invalidateQueries());

    expect(await screen.findByRole('listitem')).toHaveAttribute('aria-current', 'true');
    expect(oldCode).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('is found once the requests are read, on the page opened by such an address', async () => {
    serveChanges();
    renderCard('#code-change-pcc-20');

    expect(await screen.findByRole('link', { name: 'DT00126' })).toHaveFocus();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
