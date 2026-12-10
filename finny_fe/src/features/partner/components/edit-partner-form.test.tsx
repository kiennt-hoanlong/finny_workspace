import { EApiErrorCode, EPartnerKind } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { partnerFixture, renderWithProviders, server } from '@/test-utils';

import { EditPartnerForm } from './edit-partner-form';

import type { IPartner } from '@finny/shared';

/** Keeps the body of every `PATCH /partners/:id` and answers with the saved partner. */
const answerUpdates = () => {
  const bodies: unknown[] = [];
  server.use(
    http.patch('*/partners/:id', async ({ request, params }) => {
      bodies.push({ id: params.id, body: await request.json() });
      return HttpResponse.json(partnerFixture);
    }),
  );
  return bodies;
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('EditPartnerForm', () => {
  it('opens with the saved partner and a code that cannot change (P0-T06-S4)', () => {
    const partner: IPartner = {
      ...partnerFixture,
      isCustomer: true,
      address: '12 Lang Ha, Dong Da, Ha Noi',
      phone: '0243 123 4567',
      email: 'ketoan@anphat.test',
      shortName: 'An Phat',
      contactName: 'Ms Lan',
      receivableCreditDays: 15,
      payableCreditDays: 30,
    };
    renderWithProviders(<EditPartnerForm partner={partner} />);

    const code = screen.getByLabelText('Partner code');
    expect(code).toHaveValue('NCC0001');
    expect(code).toBeDisabled();
    expect(code).toHaveAccessibleDescription('The code changes only through "Change code"');
    expect(screen.getByLabelText('Partner name')).toHaveValue('An Phat Paper Co., Ltd');
    expect(screen.getByRole('combobox', { name: 'Partner type' })).toHaveTextContent(
      'Organization',
    );
    expect(screen.getByLabelText('Tax code')).toHaveValue('0101234567');
    expect(screen.getByLabelText('Is a customer')).toBeChecked();
    expect(screen.getByLabelText('Is a supplier')).toBeChecked();
    expect(screen.getByLabelText('Address')).toHaveValue('12 Lang Ha, Dong Da, Ha Noi');
    expect(screen.getByLabelText('Email')).toHaveValue('ketoan@anphat.test');
    expect(screen.getByLabelText('Phone')).toHaveValue('0243 123 4567');
    expect(screen.getByLabelText('Short name')).toHaveValue('An Phat');
    expect(screen.getByLabelText('Contact person')).toHaveValue('Ms Lan');
    expect(screen.getByLabelText('Receivable')).toHaveValue('15');
    expect(screen.getByLabelText('Payable')).toHaveValue('30');
  });

  it('saves the fields of the form, never the code, and goes back to the partner', async () => {
    const updates = answerUpdates();
    const { router } = renderWithProviders(
      <EditPartnerForm partner={{ ...partnerFixture, receivableCreditDays: 15 }} />,
    );

    const name = screen.getByLabelText('Partner name');
    await userEvent.clear(name);
    await userEvent.type(name, '  An Phat Paper JSC ');
    await userEvent.type(screen.getByLabelText('Phone'), '0243 123 4567');
    await userEvent.type(screen.getByLabelText('Contact person'), 'Ms Lan');
    // An emptied box takes the term away.
    await userEvent.clear(screen.getByLabelText('Receivable'));
    await userEvent.type(screen.getByLabelText('Payable'), '30');
    await save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(updates).toEqual([
      {
        id: 'pt-1',
        body: {
          name: 'An Phat Paper JSC',
          kind: EPartnerKind.Organization,
          isCustomer: false,
          isSupplier: true,
          taxCode: '0101234567',
          address: null,
          phone: '0243 123 4567',
          email: null,
          shortName: null,
          contactName: 'Ms Lan',
          receivableCreditDays: null,
          payableCreditDays: 30,
        },
      },
    ]);
  });

  it.each([
    {
      box: 'Receivable',
      otherBox: 'Payable',
      terms: { receivableCreditDays: 0, payableCreditDays: null },
    },
    {
      box: 'Payable',
      otherBox: 'Receivable',
      terms: { receivableCreditDays: null, payableCreditDays: 0 },
    },
  ])(
    'keeps a $box term of 0 days, payment on the day, apart from no term at all',
    async ({ box, otherBox, terms }) => {
      const updates = answerUpdates();
      renderWithProviders(<EditPartnerForm partner={{ ...partnerFixture, ...terms }} />);

      expect(screen.getByLabelText(box)).toHaveValue('0');
      expect(screen.getByLabelText(otherBox)).toHaveValue('');
      await save();

      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0]).toMatchObject({ body: terms });
    },
  );

  it('checks the form before saving: nothing is sent while a field is wrong', async () => {
    const updates = answerUpdates();
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await userEvent.clear(screen.getByLabelText('Tax code'));
    await userEvent.type(screen.getByLabelText('Email'), 'not-an-email');
    await save();

    expect(await screen.findByText('An organization needs a tax code')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInvalid();
    expect(updates).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('says that a partner merged in the meantime can no longer change', async () => {
    server.use(
      http.patch('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
      ),
    );
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This partner was merged into another one and can no longer change',
    );
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('shows why another failed save did not go through', async () => {
    server.use(http.patch('*/partners/:id', () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
  });

  it('leads back to the partner on "Cancel"', () => {
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-1',
    );
  });
});
