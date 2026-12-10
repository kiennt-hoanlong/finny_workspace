import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture, renderWithProviders, server, stubModalDialogs } from '@/test-utils';

import { CreatePartnerForm } from './create-partner-form';

import type { IPartner } from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

/** P0-T06-S2: the partner that already carries the tax code typed on the form. */
const existingPartner: IPartner = {
  ...partnerFixture,
  id: 'pt-125',
  code: 'DT00125',
  name: 'Minh An Materials Co., Ltd',
  address: '12 Lang Ha, Dong Da, Ha Noi',
  groups: [],
};

const pageOf = (items: IPartner[]): IPaginatedResponse<IPartner> => ({
  items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: 1 },
});

/**
 * Answers the lookup by tax code with `matches`, and keeps the query of every lookup and the
 * body of every `POST /partners`.
 */
const answerPartners = (matches: IPartner[] = []) => {
  const requests = { lookups: [] as URLSearchParams[], bodies: [] as unknown[] };
  server.use(
    http.get('*/partners', ({ request }) => {
      requests.lookups.push(new URL(request.url).searchParams);
      return HttpResponse.json(pageOf(matches));
    }),
    http.post('*/partners', async ({ request }) => {
      requests.bodies.push(await request.json());
      return HttpResponse.json(partnerFixture, { status: 201 });
    }),
  );
  return requests;
};

/** Fills in a supplier the schema accepts. */
const fillSupplier = async ({ code = 'ncc0001', taxCode = '0101234567' } = {}) => {
  await userEvent.type(screen.getByLabelText('Partner code'), code);
  await userEvent.type(screen.getByLabelText('Partner name'), 'An Phat Paper Co., Ltd');
  await userEvent.type(screen.getByLabelText('Tax code'), taxCode);
  await userEvent.click(screen.getByLabelText('Is a supplier'));
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

beforeAll(stubModalDialogs);

describe('CreatePartnerForm', () => {
  it('shows what is missing at each field and sends nothing', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await save();

    const code = screen.getByLabelText('Partner code');
    expect(await screen.findAllByText('This field is required')).toHaveLength(2);
    expect(code).toBeInvalid();
    expect(screen.getByLabelText('Partner name')).toBeInvalid();
    expect(screen.getByText('An organization needs a tax code')).toBeInTheDocument();
    expect(screen.getByText('Pick at least one role')).toBeInTheDocument();
    expect(code).toHaveFocus();
    expect(requests).toEqual({ lookups: [], bodies: [] });
    expect(router.state.location.pathname).toBe('/');
  });

  it('lets an individual go without a tax code, and one role is enough', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    await save();
    expect(await screen.findByText('An organization needs a tax code')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('combobox', { name: 'Partner type' }));
    await userEvent.click(screen.getByRole('option', { name: 'Individual' }));
    await userEvent.click(screen.getByLabelText('Is a supplier'));

    await waitFor(() =>
      expect(screen.queryByText('An organization needs a tax code')).not.toBeInTheDocument(),
    );
    expect(screen.queryByText('Pick at least one role')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Tax code')).not.toBeRequired();
    expect(requests.bodies).toEqual([]);
  });

  it('creates the partner and opens it (P0-T06-S1)', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(requests.lookups.map((query) => query.get('taxCode'))).toEqual(['0101234567']);
    expect(requests.bodies).toEqual([
      {
        code: 'NCC0001',
        name: 'An Phat Paper Co., Ltd',
        kind: 'ORGANIZATION',
        isCustomer: false,
        isSupplier: true,
        taxCode: '0101234567',
        address: null,
        phone: null,
        email: null,
      },
    ]);
  });

  it('says at the code field that another partner has the code (P0-T06-S1)', async () => {
    answerPartners();
    server.use(
      http.post('*/partners', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerCodeTaken }, { status: 409 }),
      ),
    );
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier({ taxCode: '0309876543' });
    await save();

    expect(await screen.findByText('Another partner already has this code')).toBeInTheDocument();
    const code = screen.getByLabelText('Partner code');
    expect(code).toBeInvalid();
    expect(code).toHaveFocus();
    expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('asks before creating a partner whose tax code another one has (P0-T06-S2)', async () => {
    const requests = answerPartners([existingPartner]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    const dialog = await screen.findByRole('dialog', {
      name: 'Is it DT00125 Minh An Materials Co., Ltd?',
    });
    const row = within(within(dialog).getByRole('table')).getByRole('row', { selected: true });
    expect(within(row).getByText('DT00125')).toBeInTheDocument();
    expect(within(row).getByText('12 Lang Ha, Dong Da, Ha Noi')).toBeInTheDocument();
    expect(within(dialog).getByText('Suggested because the tax code matches')).toBeInTheDocument();
    expect(requests.bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(requests.bodies).toEqual([]);
  });

  it('creates the partner anyway on "No, create a new one" (P0-T06-S2)', async () => {
    const requests = answerPartners([existingPartner]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    await userEvent.click(await screen.findByRole('button', { name: 'No, create a new one' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.bodies).toHaveLength(1);
    expect(requests.bodies[0]).toMatchObject({ code: 'NCC0001', taxCode: '0101234567' });
  });

  it('goes back to the form on Escape, and asks again on the next save', async () => {
    const requests = answerPartners([existingPartner]);
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    await screen.findByRole('dialog');
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await save();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(requests.lookups).toHaveLength(2);
    expect(requests.bodies).toEqual([]);
  });

  it('does not offer a merged partner: it can no longer be used', async () => {
    const requests = answerPartners([{ ...existingPartner, status: EPartnerStatus.Merged }]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(requests.bodies).toHaveLength(1);
  });

  it('creates nothing when the lookup fails, and says why', async () => {
    const requests = answerPartners();
    server.use(http.get('*/partners', () => HttpResponse.json({}, { status: 503 })));
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(requests.bodies).toEqual([]);
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('warns that the partner may have been saved when the request ran out of time', async () => {
    answerPartners();
    server.use(http.post('*/partners', () => HttpResponse.json({}, { status: 504 })));
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(
      await screen.findByText(/Your action may have gone through: check before you try again/),
    ).toBeInTheDocument();
  });

  it('leads back to the list on "Cancel"', () => {
    renderWithProviders(<CreatePartnerForm />);
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
  });
});
