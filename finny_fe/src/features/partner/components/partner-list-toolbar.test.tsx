import { EApiErrorCode, EPartnerSource, EPartnerStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  partnerFixture,
  partnerGroupFixture,
  partnerPageFixture,
  renderWithProviders,
  server,
} from '@/test-utils';

import { PartnerList } from './partner-list';
import { PartnerListToolbar } from './partner-list-toolbar';

/** The toolbar writes the URL; the list shows what it asks the API for. */
const renderDirectory = (
  searchParams = '',
  answer: (asked: URLSearchParams) => Response | Promise<Response> = () =>
    HttpResponse.json(partnerPageFixture),
) => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', ({ request }) => {
      const asked = new URL(request.url).searchParams;
      requests.push(asked);
      return answer(asked);
    }),
  );
  renderWithProviders(
    <>
      <PartnerListToolbar />
      <PartnerList loading={<p>loading partners</p>} renderError={() => <p>failed</p>} />
    </>,
    { searchParams, hasUrlMemory: true },
  );
  return requests;
};

const filter = (name: string): HTMLElement => screen.getByRole('combobox', { name });

const chooseOption = async (field: string, option: string): Promise<void> => {
  await userEvent.click(filter(field));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

const clearFilters = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));

/** Every filter as the list opens on it (UC 4.1 step 4). */
const expectDefaultFilters = (): void => {
  expect(filter('Role')).toHaveTextContent('All');
  expect(filter('Status')).toHaveTextContent('In use');
  expect(filter('Source')).toHaveTextContent('All');
  expect(filter('Group company')).toHaveTextContent('All');
  expect(filter('Partner group')).toHaveTextContent('All');
  expect(screen.getByRole('button', { name: 'Created All' })).toBeInTheDocument();
};

describe('PartnerListToolbar', () => {
  it('shows every filter at its default, with no button to open them', () => {
    renderWithProviders(<PartnerListToolbar />);

    expectDefaultFilters();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Clear filters',
      'All',
    ]);
  });

  it('searches once typing pauses, from the first page', async () => {
    const requests = renderDirectory('?page=3');
    await screen.findByText(partnerFixture.code);

    await userEvent.type(screen.getByRole('searchbox', { name: 'Search partners' }), 'minh an');

    await waitFor(() => expect(requests.at(-1)?.get('q')).toBe('minh an'));
    expect(requests[0]?.get('page')).toBe('3');
    expect(requests.at(-1)?.get('page')).toBe('1');
    // One request for the whole text, none per keystroke.
    expect(requests.filter((query) => query.has('q'))).toHaveLength(1);
  });

  it('keeps the search text of the URL in the box', async () => {
    renderDirectory('?q=minh+an');
    expect(await screen.findByRole('searchbox', { name: 'Search partners' })).toHaveValue(
      'minh an',
    );
  });

  it('filters by role, from the first page', async () => {
    const requests = renderDirectory('?page=2');
    await screen.findByText(partnerFixture.code);

    await chooseOption('Role', 'Supplier');

    await waitFor(() => expect(requests.at(-1)?.get('isSupplier')).toBe('true'));
    expect(requests.at(-1)?.has('isCustomer')).toBe(false);
    expect(requests.at(-1)?.get('page')).toBe('1');
  });

  it('asks for every status, or for one', async () => {
    const requests = renderDirectory();
    await screen.findByText(partnerFixture.code);

    await chooseOption('Status', 'All');
    await waitFor(() => expect(requests.at(-1)?.has('status')).toBe(false));

    await chooseOption('Status', 'Inactive');
    await waitFor(() => expect(requests.at(-1)?.get('status')).toBe(EPartnerStatus.Inactive));
  });

  it.each([
    ['Source', 'Excel import', 'source', EPartnerSource.Excel],
    ['Group company', 'Yes', 'isInternal', 'true'],
    ['Group company', 'No', 'isInternal', 'false'],
    ['Partner group', 'VPP Office supplies', 'groupId', partnerGroupFixture.id],
  ])(
    'filters by "%s": "%s", from the first page, and lets go of it',
    async (field, option, parameter, value) => {
      const requests = renderDirectory('?page=2');
      await screen.findByText(partnerFixture.code);
      expect(requests[0]?.has(parameter)).toBe(false);

      await chooseOption(field, option);
      await waitFor(() => expect(requests.at(-1)?.get(parameter)).toBe(value));
      expect(requests.at(-1)?.get('page')).toBe('1');
      expect(filter(field)).toHaveTextContent(option);

      await chooseOption(field, 'All');
      await waitFor(() => expect(requests.at(-1)?.has(parameter)).toBe(false));
    },
  );

  it('shows that the address narrows the list to a group which is no more', async () => {
    const gone = '5e0c1f6a-2f0b-4a53-9d55-7a1f0c9be0ff';
    const requests = renderDirectory(`?group=${gone}`);
    await screen.findByText(partnerFixture.code);

    await waitFor(() => expect(filter('Partner group')).toHaveTextContent('—'));
    expect(requests[0]?.get('groupId')).toBe(gone);
  });

  it('lists every group when the address names none that could be: the API would refuse it', async () => {
    const requests = renderDirectory('?group=VPP');
    await screen.findByText(partnerFixture.code);

    expect(filter('Partner group')).toHaveTextContent('All');
    expect(requests[0]?.has('groupId')).toBe(false);
  });

  it('says why the groups could not be read, and reads them again; the list stays in use', async () => {
    server.use(
      http.get(
        '*/partner-groups',
        () => HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }),
        { once: true },
      ),
    );
    renderDirectory();
    await screen.findByText(partnerFixture.code);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong');
    expect(filter('Partner group')).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    await waitFor(() => expect(filter('Partner group')).toBeEnabled());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('PartnerListToolbar, "Xóa bộ lọc" (UC 4.1 step 4)', () => {
  it('case 4: puts every filter back to its default, from the first page, and keeps the search', async () => {
    const requests = renderDirectory(
      `?q=minh+an&role=supplier&status=INACTIVE&internal=yes&group=${partnerGroupFixture.id}` +
        '&source=EXCEL&createdFrom=2026-12-01&createdTo=2026-12-15&page=2',
    );
    await screen.findByText(partnerFixture.code);
    expect(Object.fromEntries(requests[0] ?? [])).toEqual({
      page: '2',
      limit: '50',
      q: 'minh an',
      isSupplier: 'true',
      status: 'INACTIVE',
      isInternal: 'true',
      groupId: partnerGroupFixture.id,
      source: 'EXCEL',
      createdFrom: '2026-12-01',
      createdTo: '2026-12-15',
    });

    await clearFilters();

    await waitFor(() => expect(requests).toHaveLength(2));
    expect(Object.fromEntries(requests[1] ?? [])).toEqual({
      page: '1',
      limit: '50',
      q: 'minh an',
      status: 'ACTIVE',
    });
    expectDefaultFilters();
    expect(screen.getByRole('searchbox', { name: 'Search partners' })).toHaveValue('minh an');
  });

  it('says that nothing matched until the whole list is read, never that there is no partner', async () => {
    const { promise, resolve } = Promise.withResolvers<undefined>();
    renderDirectory('?source=EXCEL', async (asked) => {
      if (!asked.has('source')) await promise;
      return HttpResponse.json({
        items: [],
        meta: { page: 1, limit: 50, total: 0, totalPages: 0 },
      });
    });
    expect(await screen.findByText('No matching results')).toBeInTheDocument();

    await clearFilters();

    expect(filter('Source')).toHaveTextContent('All');
    expect(screen.getByText('No matching results')).toBeInTheDocument();
    expect(screen.queryByText('No partner in use yet')).not.toBeInTheDocument();
    resolve(undefined);
    expect(await screen.findByText('No partner in use yet')).toBeInTheDocument();
  });

  it('empties a day that could not be read too', async () => {
    renderDirectory();
    await userEvent.click(await screen.findByRole('button', { name: 'Created All' }));
    await userEvent.type(screen.getByLabelText('From'), '31/06/2027');

    await clearFilters();
    await userEvent.click(screen.getByRole('button', { name: 'Created All' }));

    expect(screen.getByLabelText('From')).toHaveValue('');
    expect(screen.getByLabelText('From')).not.toHaveAttribute('aria-invalid', 'true');
  });
});

describe('PartnerListToolbar, "Ngày tạo"', () => {
  const openCreated = async (name: string) => {
    await userEvent.click(await screen.findByRole('button', { name }));
    return within(screen.getByRole('dialog', { name: 'Created' }));
  };

  /** A day of an open calendar; its name is in Vietnamese whatever the language of the page. */
  const dayOf = (calendar: HTMLElement, iso: string): Element => {
    const day = calendar.querySelector(`[data-date="${iso}"]`);
    if (!day) throw new Error(`The calendar does not show ${iso}`);
    return day;
  };

  it('filters from one day to another, from the first page', async () => {
    const requests = renderDirectory('?page=3');
    await screen.findByText(partnerFixture.code);

    const panel = await openCreated('Created All');
    await userEvent.type(panel.getByLabelText('From'), '01012027');
    await userEvent.type(panel.getByLabelText('To'), '31012027');

    await waitFor(() => expect(requests.at(-1)?.get('createdTo')).toBe('2027-01-31'));
    expect(requests.at(-1)?.get('createdFrom')).toBe('2027-01-01');
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(
      screen.getByRole('button', { name: 'Created 01/01/2027 – 31/01/2027' }),
    ).toBeInTheDocument();
  });

  it('picks a day in a calendar, the first day never after the last', async () => {
    const requests = renderDirectory('?createdFrom=2027-01-15&createdTo=2027-01-20');
    const panel = await openCreated('Created 15/01/2027 – 20/01/2027');

    await userEvent.click(panel.getByRole('button', { name: 'Pick the last day' }));
    const last = screen.getByRole('dialog', { name: 'Pick the last day' });
    expect(dayOf(last, '2027-01-14')).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(dayOf(last, '2027-01-25'));

    await waitFor(() => expect(requests.at(-1)?.get('createdTo')).toBe('2027-01-25'));
    expect(requests.at(-1)?.get('createdFrom')).toBe('2027-01-15');

    await userEvent.click(panel.getByRole('button', { name: 'Pick the first day' }));
    const first = screen.getByRole('dialog', { name: 'Pick the first day' });
    expect(dayOf(first, '2027-01-25')).not.toHaveAttribute('aria-disabled');
    expect(dayOf(first, '2027-01-26')).toHaveAttribute('aria-disabled', 'true');
  });

  it('closes only the calendar on Escape, then the panel on the next Escape', async () => {
    renderDirectory();
    const panel = await openCreated('Created All');

    await userEvent.click(panel.getByRole('button', { name: 'Pick the first day' }));
    const calendar = screen.getByRole('dialog', { name: 'Pick the first day' });
    expect(calendar.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');

    expect(calendar).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Created' })).toBeInTheDocument();
    expect(panel.getByLabelText('From')).toHaveFocus();

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Created' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Created All' })).toHaveFocus();
  });

  describe('a range that runs backwards (MSG-CHUNG-16)', () => {
    const ORDER = 'The start date must be before or equal to the end date. Choose again';
    const BACKWARDS = 'Created 31/01/2027 – 01/01/2027';

    it('says so in the panel as it is typed, and filters by neither day', async () => {
      const requests = renderDirectory('?createdFrom=2027-01-31&page=2');
      const panel = await openCreated('Created from 31/01/2027');
      await userEvent.type(panel.getByLabelText('To'), '01012027');

      expect(await panel.findByRole('alert')).toHaveTextContent(ORDER);
      await waitFor(() => expect(requests.at(-1)?.has('createdFrom')).toBe(false));
      expect(requests.at(-1)?.has('createdTo')).toBe(false);
      expect(requests.at(-1)?.get('page')).toBe('1');
      expect(requests.some((query) => query.has('createdTo'))).toBe(false);
    });

    it('says so under the field once the panel is closed, a reload included, until it is right', async () => {
      const requests = renderDirectory('?createdFrom=2027-01-31&createdTo=2027-01-01');

      const trigger = await screen.findByRole('button', { name: BACKWARDS });
      expect(trigger).toHaveAccessibleDescription(ORDER);
      expect(screen.getByText(ORDER)).toBeVisible();
      await waitFor(() => expect(requests).toHaveLength(1));
      expect(requests[0]?.has('createdFrom')).toBe(false);

      const panel = await openCreated(BACKWARDS);
      await userEvent.clear(panel.getByLabelText('From'));
      await userEvent.type(panel.getByLabelText('From'), '01/01/2027');

      await waitFor(() => expect(requests.at(-1)?.get('createdFrom')).toBe('2027-01-01'));
      expect(requests.at(-1)?.get('createdTo')).toBe('2027-01-01');
      expect(screen.queryByText(ORDER)).not.toBeInTheDocument();
    });
  });

  it('keeps the days of the URL, and clears them', async () => {
    const requests = renderDirectory('?createdFrom=2027-01-01&createdTo=2027-01-31&page=2');

    const panel = await openCreated('Created 01/01/2027 – 31/01/2027');
    expect(panel.getByLabelText('From')).toHaveValue('01/01/2027');
    expect(panel.getByLabelText('To')).toHaveValue('31/01/2027');
    expect(requests[0]?.get('createdFrom')).toBe('2027-01-01');

    await userEvent.click(panel.getByRole('button', { name: 'Clear dates' }));

    await waitFor(() => expect(requests.at(-1)?.has('createdFrom')).toBe(false));
    expect(requests.at(-1)?.has('createdTo')).toBe(false);
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(screen.getByRole('button', { name: 'Created All' })).toBeInTheDocument();
  });

  it.each([
    ['?createdFrom=2027-01-01', 'Created from 01/01/2027', ['2027-01-01', null]],
    ['?createdTo=2027-01-31', 'Created until 31/01/2027', [null, '2027-01-31']],
    // A day that does not exist, as in an address edited by hand, filters nothing.
    ['?createdFrom=2027-02-30', 'Created All', [null, null]],
  ])('reads %s as "%s"', async (searchParams, name, days) => {
    const requests = renderDirectory(searchParams);

    expect(await screen.findByRole('button', { name })).toBeInTheDocument();
    await waitFor(() => expect(requests).toHaveLength(1));
    expect([requests[0]?.get('createdFrom'), requests[0]?.get('createdTo')]).toEqual(days);
  });

  describe('a day that does not exist (US-01 E13, E14)', () => {
    const SENTENCE = 'From is not valid. Enter the date as dd/mm/yyyy';

    it('opens the end it narrowed, says so under the box, and filters again once right', async () => {
      const requests = renderDirectory('?createdFrom=2027-01-15');
      const panel = await openCreated('Created from 15/01/2027');
      const from = panel.getByLabelText('From');
      await userEvent.clear(from);
      await userEvent.type(from, '31/06/2027');
      await userEvent.tab();

      expect(await panel.findByText(SENTENCE)).toBeInTheDocument();
      expect(from).toHaveValue('31/06/2027');
      expect(from).toHaveAttribute('aria-invalid', 'true');
      await waitFor(() => expect(requests.at(-1)?.has('createdFrom')).toBe(false));
      expect(requests.map((query) => query.get('createdFrom'))).not.toContain('31/06/2027');

      await userEvent.clear(from);
      await userEvent.type(from, '30/06/2027');
      await userEvent.tab();
      await waitFor(() => expect(requests.at(-1)?.get('createdFrom')).toBe('2027-06-30'));
      expect(panel.queryByText(SENTENCE)).not.toBeInTheDocument();
    });

    it('says it again when the panel is closed on it and opened again (C3)', async () => {
      renderDirectory();
      const panel = await openCreated('Created All');
      await userEvent.type(panel.getByLabelText('From'), '31/06/2027');
      await userEvent.click(document.body);
      expect(screen.queryByRole('dialog', { name: 'Created' })).not.toBeInTheDocument();

      const again = await openCreated('Created All');
      expect(again.getByLabelText('From')).toHaveValue('31/06/2027');
      expect(again.getByLabelText('From')).toHaveAttribute('aria-invalid', 'true');
      expect(again.getByText(SENTENCE)).toBeInTheDocument();
    });

    it('goes with "Clear dates" when it is all the boxes hold, and disables it again', async () => {
      renderDirectory();
      const panel = await openCreated('Created All');
      const clear = panel.getByRole('button', { name: 'Clear dates' });
      expect(clear).toBeDisabled();
      await userEvent.type(panel.getByLabelText('From'), '31/06/2027');
      expect(clear).toBeEnabled();
      await userEvent.click(clear);

      expect(panel.getByLabelText('From')).toHaveValue('');
      expect(panel.queryByText(SENTENCE)).not.toBeInTheDocument();
      expect(clear).toBeDisabled();
    });

    it('goes with "Clear dates"', async () => {
      renderDirectory('?createdTo=2027-01-31');
      const panel = await openCreated('Created until 31/01/2027');
      await userEvent.type(panel.getByLabelText('From'), '31/06/2027');
      await userEvent.click(panel.getByRole('button', { name: 'Clear dates' }));

      expect(panel.getByLabelText('From')).toHaveValue('');
      expect(panel.getByLabelText('To')).toHaveValue('');
      expect(panel.queryByText(SENTENCE)).not.toBeInTheDocument();
    });
  });
});
