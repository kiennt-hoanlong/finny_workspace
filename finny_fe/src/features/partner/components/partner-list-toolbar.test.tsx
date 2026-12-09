import { EPartnerStatus } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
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
