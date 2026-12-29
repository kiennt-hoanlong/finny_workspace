import { EPartnerStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture, partnerPageFixture, renderWithProviders, server } from '@/test-utils';

import { PartnerList } from './partner-list';
import { PartnerListToolbar } from './partner-list-toolbar';

/** The toolbar writes the URL; the list shows what it asks the API for. */
const renderDirectory = (searchParams = '') => {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(partnerPageFixture);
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

const chooseOption = async (field: string, option: string): Promise<void> => {
  await userEvent.click(screen.getByRole('combobox', { name: field }));
  await userEvent.click(screen.getByRole('option', { name: option }));
};

describe('PartnerListToolbar', () => {
  it('opens on every role and the partners in use', async () => {
    renderDirectory();
    expect(await screen.findByRole('combobox', { name: 'Role' })).toHaveTextContent('Role: All');
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Status: In use');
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

    await chooseOption('Role', 'Role: Supplier');

    await waitFor(() => expect(requests.at(-1)?.get('isSupplier')).toBe('true'));
    expect(requests.at(-1)?.has('isCustomer')).toBe(false);
    expect(requests.at(-1)?.get('page')).toBe('1');
  });

  it('asks for every status, or for one', async () => {
    const requests = renderDirectory();
    await screen.findByText(partnerFixture.code);

    await chooseOption('Status', 'Status: All');
    await waitFor(() => expect(requests.at(-1)?.has('status')).toBe(false));

    await chooseOption('Status', 'Status: Inactive');
    await waitFor(() => expect(requests.at(-1)?.get('status')).toBe(EPartnerStatus.Inactive));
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

    const panel = await openCreated('Created: All');
    await userEvent.type(panel.getByLabelText('From'), '01012027');
    await userEvent.type(panel.getByLabelText('To'), '31012027');

    await waitFor(() => expect(requests.at(-1)?.get('createdTo')).toBe('2027-01-31'));
    expect(requests.at(-1)?.get('createdFrom')).toBe('2027-01-01');
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(
      screen.getByRole('button', { name: 'Created: 01/01/2027 – 31/01/2027' }),
    ).toBeInTheDocument();
  });

  it('picks a day in a calendar, the first day never after the last', async () => {
    const requests = renderDirectory('?createdFrom=2027-01-15&createdTo=2027-01-20');
    const panel = await openCreated('Created: 15/01/2027 – 20/01/2027');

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
    const panel = await openCreated('Created: All');

    await userEvent.click(panel.getByRole('button', { name: 'Pick the first day' }));
    const calendar = screen.getByRole('dialog', { name: 'Pick the first day' });
    expect(calendar.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');

    expect(calendar).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Created' })).toBeInTheDocument();
    expect(panel.getByLabelText('From')).toHaveFocus();

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog', { name: 'Created' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Created: All' })).toHaveFocus();
  });

  it('keeps the days of the URL, and clears them', async () => {
    const requests = renderDirectory('?createdFrom=2027-01-01&createdTo=2027-01-31&page=2');

    const panel = await openCreated('Created: 01/01/2027 – 31/01/2027');
    expect(panel.getByLabelText('From')).toHaveValue('01/01/2027');
    expect(panel.getByLabelText('To')).toHaveValue('31/01/2027');
    expect(requests[0]?.get('createdFrom')).toBe('2027-01-01');

    await userEvent.click(panel.getByRole('button', { name: 'Clear dates' }));

    await waitFor(() => expect(requests.at(-1)?.has('createdFrom')).toBe(false));
    expect(requests.at(-1)?.has('createdTo')).toBe(false);
    expect(requests.at(-1)?.get('page')).toBe('1');
    expect(screen.getByRole('button', { name: 'Created: All' })).toBeInTheDocument();
  });

  it.each([
    ['?createdFrom=2027-01-01', 'Created: from 01/01/2027', ['2027-01-01', null]],
    ['?createdTo=2027-01-31', 'Created: until 31/01/2027', [null, '2027-01-31']],
    // A day that does not exist, as in an address edited by hand, filters nothing.
    ['?createdFrom=2027-02-30', 'Created: All', [null, null]],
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
      const panel = await openCreated('Created: from 15/01/2027');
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
      const panel = await openCreated('Created: All');
      await userEvent.type(panel.getByLabelText('From'), '31/06/2027');
      await userEvent.click(document.body);
      expect(screen.queryByRole('dialog', { name: 'Created' })).not.toBeInTheDocument();

      const again = await openCreated('Created: All');
      expect(again.getByLabelText('From')).toHaveValue('31/06/2027');
      expect(again.getByLabelText('From')).toHaveAttribute('aria-invalid', 'true');
      expect(again.getByText(SENTENCE)).toBeInTheDocument();
    });

    it('goes with "Clear dates" when it is all the boxes hold, and disables it again', async () => {
      renderDirectory();
      const panel = await openCreated('Created: All');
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
      const panel = await openCreated('Created: until 31/01/2027');
      await userEvent.type(panel.getByLabelText('From'), '31/06/2027');
      await userEvent.click(panel.getByRole('button', { name: 'Clear dates' }));

      expect(panel.getByLabelText('From')).toHaveValue('');
      expect(panel.getByLabelText('To')).toHaveValue('');
      expect(panel.queryByText(SENTENCE)).not.toBeInTheDocument();
    });
  });
});
