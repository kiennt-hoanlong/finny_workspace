import { EApiErrorCode, EPartnerStatus } from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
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

/** Another partner with the same tax code: the user picks one of the two. */
const otherPartner: IPartner = {
  ...existingPartner,
  id: 'pt-126',
  code: 'DT00126',
  name: 'Minh An Trading Co., Ltd',
  address: '5 Kim Ma, Ba Dinh, Ha Noi',
};

/** The one message under the two credit days boxes. */
const CREDIT_DAYS_MESSAGE = 'Credit days are a whole number from 0 to 999';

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

interface IAliasAnswers {
  /** A new failure for every request, in place of the partner. */
  failure?: () => Response;
  /** Every answer waits for this. */
  hold?: Promise<void>;
}

/**
 * Answers `POST /partners/:id/aliases` with the partner of that id carrying the new name, and keeps
 * the partner id and the body of every request.
 */
const answerAliases = ({ failure, hold }: IAliasAnswers = {}) => {
  const requests: { id: unknown; body: unknown }[] = [];
  server.use(
    http.post('*/partners/:id/aliases', async ({ request, params }) => {
      const body = (await request.json()) as { name: string };
      requests.push({ id: params.id, body });
      await hold;
      if (failure) return failure();
      const partner = [existingPartner, otherPartner].find(({ id }) => id === params.id);
      if (!partner) return HttpResponse.json({}, { status: 404 });
      return HttpResponse.json({ ...partner, aliases: [body.name] });
    }),
  );
  return requests;
};

/**
 * Picks a partner in the dialog by its radio button: in the table of a wide screen, where the row
 * takes the click too, or in the cards of a phone, where the radio is all there is.
 */
const pick = async (dialog: HTMLElement, code: string, view: 'table' | 'list' = 'table') =>
  userEvent.click(within(within(dialog).getByRole(view)).getByLabelText(`Select ${code}`));

/** Fills in a supplier the schema accepts. An empty `code` leaves the box as it is. */
const fillSupplier = async ({ code = 'ncc0001', taxCode = '0101234567' } = {}) => {
  if (code) await userEvent.type(screen.getByLabelText('Partner code'), code);
  await userEvent.type(screen.getByLabelText('Partner name'), 'An Phat Paper Co., Ltd');
  if (taxCode) await userEvent.type(screen.getByLabelText('Tax code'), taxCode);
  await userEvent.click(screen.getByLabelText('Is a supplier'));
};

const chooseKind = async (kind: 'Organization' | 'Individual') => {
  await userEvent.click(screen.getByRole('combobox', { name: 'Partner type' }));
  await userEvent.click(screen.getByRole('option', { name: kind }));
};

/** Ticks "Công ty trong nhóm", then picks `company` in "Pháp nhân tương ứng" once it is listed. */
const pickInternalCompany = async (company: string) => {
  await userEvent.click(screen.getByLabelText('The partner is another company of the group'));
  await userEvent.click(screen.getByRole('combobox', { name: 'Matching company' }));
  await userEvent.click(await screen.findByRole('option', { name: company }));
};

/** Answers `POST /partners` with the refusal `code` of the backend. */
const refuseCreation = (code: EApiErrorCode, status = 400) => {
  server.use(http.post('*/partners', () => HttpResponse.json({ code }, { status })));
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

const NAME_REQUIRED = 'Enter the partner name. Fill in every required field';
const TAX_CODE_REQUIRED = 'Enter the tax code. Fill in every required field';
const TAX_CODE_FORMAT =
  'The tax code is not in a valid form. Type 10 digits or the form 0123456789-001 for an ' +
  'organization, 10 or 12 digits for an individual';
const ROLE_REQUIRED = 'No role is picked. Pick Is a customer, Is a supplier or both';
const COMPANY_REQUIRED = 'Pick the matching company. Fill in every required field';

beforeAll(stubModalDialogs);

describe('CreatePartnerForm', () => {
  it('shows what is missing at each field and sends nothing', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await save();

    const name = screen.getByLabelText('Partner name');
    expect(await screen.findByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(name).toBeInvalid();
    expect(name).toHaveFocus();
    expect(screen.getByText(TAX_CODE_REQUIRED)).toBeInTheDocument();
    expect(screen.getByText(ROLE_REQUIRED)).toBeInTheDocument();
    // The code may stay empty: the backend gives the next DT code when it saves (QT-02).
    expect(screen.getByLabelText('Partner code')).toBeValid();
    expect(requests).toEqual({ lookups: [], bodies: [] });
    expect(router.state.location.pathname).toBe('/');
  });

  it('lets an individual go without a tax code, and one role is enough', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    await save();
    expect(await screen.findByText(TAX_CODE_REQUIRED)).toBeInTheDocument();

    await chooseKind('Individual');
    await userEvent.click(screen.getByLabelText('Is a supplier'));

    await waitFor(() => expect(screen.queryByText(TAX_CODE_REQUIRED)).not.toBeInTheDocument());
    expect(screen.queryByText(ROLE_REQUIRED)).not.toBeInTheDocument();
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
        isForeign: false,
        taxCode: '0101234567',
        identityNo: null,
        internalCompanyId: null,
        address: null,
        phone: null,
        email: null,
        shortName: null,
        contactName: null,
        receivableCreditDays: null,
        payableCreditDays: null,
      },
    ]);
  });

  it('leaves an empty code to the backend, which gives the next DT code (P0-T06.8 B1)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    const code = screen.getByLabelText('Partner code');
    expect(code).not.toBeRequired();
    expect(code).toHaveAttribute('placeholder', 'Leave empty to have one assigned');

    await fillSupplier({ code: '' });
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({ code: null });
  });

  it('says a code longer than 30 characters is too long, and sends nothing (5c)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier({ code: `ncc${'0'.repeat(28)}` });
    await save();

    expect(
      await screen.findByText('The partner code is longer than 30 characters. Use a shorter code'),
    ).toBeInTheDocument();
    const code = screen.getByLabelText('Partner code');
    expect(code).toBeInvalid();
    expect(code).toHaveFocus();
    expect(requests).toEqual({ lookups: [], bodies: [] });
  });

  it.each([
    { taxCode: '', lookups: [], sent: null },
    { taxCode: 'gb 123/456', lookups: ['GB 123/456'], sent: 'GB 123/456' },
  ])(
    'saves a foreign organization with the tax code $taxCode, as QT-04 allows (B3)',
    async ({ taxCode, lookups, sent }) => {
      const requests = answerPartners();
      renderWithProviders(<CreatePartnerForm />);
      const foreign = screen.getByLabelText('The partner is abroad');
      expect(foreign).toHaveAccessibleDescription('Ticked: the tax code is optional');

      await userEvent.click(foreign);
      expect(screen.getByLabelText('Tax code')).not.toBeRequired();
      await fillSupplier({ code: '', taxCode });
      await save();

      await waitFor(() => expect(requests.bodies).toHaveLength(1));
      expect(requests.bodies[0]).toMatchObject({ isForeign: true, taxCode: sent });
      expect(requests.lookups.map((query) => query.get('taxCode'))).toEqual(lookups);
    },
  );

  it('checks the tax code of an individual in Vietnam against QT-04 (5d)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await chooseKind('Individual');
    await fillSupplier({ taxCode: '0101234567-001' });
    await save();

    expect(await screen.findByText(TAX_CODE_FORMAT)).toBeInTheDocument();
    expect(screen.getByLabelText('Tax code')).toHaveFocus();
    expect(requests).toEqual({ lookups: [], bodies: [] });
  });

  it('asks "Số giấy tờ" of an individual only, right under the tax code (field 16)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    expect(screen.queryByLabelText('ID number')).not.toBeInTheDocument();

    await chooseKind('Individual');
    const identityNo = screen.getByLabelText('ID number');
    expect(identityNo).not.toBeRequired();
    await userEvent.type(identityNo, ' 001 090 012345 ');
    await fillSupplier({ taxCode: '' });
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({
      kind: 'INDIVIDUAL',
      taxCode: null,
      identityNo: '001090012345',
    });
  });

  it('keeps no ID number for an organization, even one typed before', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await chooseKind('Individual');
    await userEvent.type(screen.getByLabelText('ID number'), 'not a number!');
    await chooseKind('Organization');
    expect(screen.queryByLabelText('ID number')).not.toBeInTheDocument();
    await fillSupplier();
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({ kind: 'ORGANIZATION', identityNo: null });
  });

  it('says what is wrong with an ID number', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await chooseKind('Individual');
    await userEvent.type(screen.getByLabelText('ID number'), 'B-1234567');
    await fillSupplier({ taxCode: '' });
    await save();

    expect(
      await screen.findByText('An ID number has only digits and unaccented letters'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('ID number')).toHaveFocus();
    expect(requests.bodies).toEqual([]);
  });

  it('shows at the tax code box that the backend refused it, not as a failed save', async () => {
    answerPartners();
    refuseCreation(EApiErrorCode.PartnerTaxCodeInvalid);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(await screen.findByText(TAX_CODE_FORMAT)).toBeInTheDocument();
    const taxCode = screen.getByLabelText('Tax code');
    expect(taxCode).toBeInvalid();
    expect(taxCode).toHaveFocus();
    expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('shows the refusal of a user who may not add partners (403)', async () => {
    answerPartners();
    refuseCreation(EApiErrorCode.PermissionDenied, 403);
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(screen.getByText('You do not have permission to do this.')).toBeInTheDocument();
  });

  it('asks which company of the group the partner is, once that is ticked (P0-T08)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    expect(screen.queryByRole('combobox', { name: 'Matching company' })).not.toBeInTheDocument();

    await fillSupplier();
    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));
    await save();

    expect(await screen.findByText(COMPANY_REQUIRED)).toBeInTheDocument();
    const picker = screen.getByRole('combobox', { name: 'Matching company' });
    expect(picker).toBeInvalid();
    expect(picker).toHaveFocus();
    expect(requests.bodies).toEqual([]);

    await userEvent.click(picker);
    await userEvent.click(await screen.findByRole('option', { name: 'Mindra Co., Ltd' }));
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({ internalCompanyId: 'co-mindra' });
    expect(requests.bodies[0]).not.toHaveProperty('isInternal');
  });

  it('sends no company once "Công ty trong nhóm" is unticked', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await pickInternalCompany('Mindra Co., Ltd');
    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));
    expect(screen.queryByRole('combobox', { name: 'Matching company' })).not.toBeInTheDocument();
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({ internalCompanyId: null });
  });

  it('shows at the picker that the company is no longer active', async () => {
    answerPartners();
    refuseCreation(EApiErrorCode.PartnerCompanyUnavailable);
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await pickInternalCompany('Mindra Co., Ltd');
    await save();

    expect(
      await screen.findByText('This company is no longer active. Pick another company'),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Matching company' })).toHaveFocus();
    expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();
  });

  it('says why the companies of the group could not be listed', async () => {
    server.use(http.get('*/internal-companies', () => HttpResponse.json({}, { status: 503 })));
    renderWithProviders(<CreatePartnerForm />);

    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));

    expect(
      await screen.findByText('The service is temporarily unavailable. Please try again later.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Matching company' })).toBeInvalid();
  });

  it('sends the short name, the contact person and both credit terms (P0-T06.8)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    const receivable = screen.getByLabelText('Receivable');
    const payable = screen.getByLabelText('Payable');
    const pair = screen.getByRole('group', { name: 'Default credit days' });
    expect(pair).toContainElement(receivable);
    expect(pair).toContainElement(payable);
    expect(receivable).toHaveValue('');
    expect(payable).toHaveValue('');
    // A phone opens its keypad of digits.
    expect(receivable).toHaveAttribute('inputmode', 'numeric');
    expect(payable).toHaveAttribute('inputmode', 'numeric');

    await fillSupplier();
    await userEvent.type(screen.getByLabelText('Short name'), ' An Phat ');
    await userEvent.type(screen.getByLabelText('Contact person'), 'Ms Lan');
    await userEvent.type(payable, '30');
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({
      shortName: 'An Phat',
      contactName: 'Ms Lan',
      receivableCreditDays: null,
      payableCreditDays: 30,
    });
  });

  it.each([
    { wrong: 'Receivable', right: 'Payable' },
    { wrong: 'Payable', right: 'Receivable' },
  ])('takes up to 999 days and points at the $wrong box when it holds more', async (boxes) => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    const right = screen.getByLabelText(boxes.right);
    const wrong = screen.getByLabelText(boxes.wrong);
    await userEvent.type(right, '999');
    await userEvent.type(wrong, '1000');
    await save();

    expect(await screen.findByText(CREDIT_DAYS_MESSAGE)).toBeInTheDocument();
    expect(wrong).toBeInvalid();
    expect(wrong).toHaveAccessibleDescription(CREDIT_DAYS_MESSAGE);
    expect(wrong).toHaveFocus();
    expect(right).toBeValid();
    expect(right).not.toHaveAccessibleDescription();
    expect(requests).toEqual({ lookups: [], bodies: [] });
  });

  it('refuses days that are not whole rather than reading "7.5" as 75 (P0-T06.8)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    const receivable = screen.getByLabelText('Receivable');
    const payable = screen.getByLabelText('Payable');
    await userEvent.type(receivable, '1,5');
    // Enter sends the form while the box still has the focus.
    await userEvent.type(payable, '7.5{Enter}');

    // One message for the pair, both boxes marked, the first one wrong takes the focus.
    expect(await screen.findAllByText(CREDIT_DAYS_MESSAGE)).toHaveLength(1);
    expect(receivable).toHaveValue('1,5');
    expect(payable).toHaveValue('7.5');
    expect(receivable).toBeInvalid();
    expect(payable).toBeInvalid();
    expect(receivable).toHaveFocus();
    expect(requests).toEqual({ lookups: [], bodies: [] });
  });

  it('says at the code field that another partner has the code (P0-T06-S1, 5c)', async () => {
    answerPartners();
    refuseCreation(EApiErrorCode.PartnerCodeTaken, 409);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier({ taxCode: '0309876543' });
    await save();

    expect(
      await screen.findByText('The partner code is already in use. Type another code'),
    ).toBeInTheDocument();
    const code = screen.getByLabelText('Partner code');
    expect(code).toBeInvalid();
    expect(code).toHaveFocus();
    expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('asks before creating a partner whose tax code another one has (P0-T06-S2)', async () => {
    const requests = answerPartners([existingPartner]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    const dialog = await screen.findByRole('dialog', {
      name: 'Is it DT00125 Minh An Materials Co., Ltd?',
    });
    expect(dialog).toHaveAccessibleDescription(
      'The tax code you typed belongs to an existing partner. Use that partner and no new one ' +
        'is created; the name "An Phat Paper Co., Ltd" is kept as another name for it.',
    );
    const row = within(within(dialog).getByRole('table')).getByRole('row', { selected: true });
    expect(within(row).getByText('DT00125')).toBeInTheDocument();
    expect(within(row).getByText('12 Lang Ha, Dong Da, Ha Noi')).toBeInTheDocument();
    expect(within(dialog).getByText('Suggested because the tax code matches')).toBeInTheDocument();
    expect(requests.bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('saves no name the partner already goes by (P0-T06-S2)', async () => {
    answerPartners([{ ...existingPartner, aliases: ['an phat  paper co., ltd'] }]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleDescription(
      'The tax code you typed belongs to an existing partner. Use that partner and no new one ' +
        'is created.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([]);
  });

  it('stays in the dialog and says why the partner could not be used', async () => {
    answerPartners([existingPartner]);
    answerAliases({
      failure: () => HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
    });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent(
      'This partner was merged into another one and can no longer be used',
    );
    expect(router.state.location.pathname).toBe('/');
    expect(within(dialog).getByRole('button', { name: 'Use this partner' })).toBeEnabled();
  });

  it('gives the reason of another failure for the partner it is about, then Escape closes', async () => {
    answerPartners([existingPartner, otherPartner]);
    const answer = Promise.withResolvers<undefined>();
    const aliases = answerAliases({
      failure: () => HttpResponse.json({}, { status: 503 }),
      hold: answer.promise,
    });
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    const dialog = await screen.findByRole('dialog');
    await pick(dialog, 'DT00126');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    await within(dialog).findByRole('button', { name: 'Saving…' });
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    answer.resolve(undefined);

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent(
      'The service is temporarily unavailable. Please try again later.',
    );
    expect(alert).not.toHaveTextContent(/merged/);
    expect(aliases).toEqual([{ id: 'pt-126', body: { name: 'An Phat Paper Co., Ltd' } }]);
    // The reason is about DT00126: it goes with another pick and comes back with DT00126.
    await pick(dialog, 'DT00125');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    await pick(dialog, 'DT00126');
    expect(within(dialog).getByRole('alert')).toBeInTheDocument();

    // The request is over: Escape closes the dialog again, and the next one starts clean.
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await save();
    expect(within(await screen.findByRole('dialog')).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('lets Escape go when the form goes away while "Use this partner" is saved', async () => {
    answerPartners([existingPartner]);
    const answer = Promise.withResolvers<undefined>();
    answerAliases({ hold: answer.promise });
    const { unmount } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    await within(dialog).findByRole('button', { name: 'Saving…' });
    unmount();

    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
    answer.resolve(undefined);
  });

  it('waits while "Use this partner" is saved: no button, no other pick, no Escape', async () => {
    const requests = answerPartners([existingPartner, otherPartner]);
    const answer = Promise.withResolvers<undefined>();
    const aliases = answerAliases({ hold: answer.promise });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    expect(await within(dialog).findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'No, create a new one' })).toBeDisabled();
    const table = within(dialog).getByRole('table');
    expect(within(table).getByLabelText('Select DT00126')).toBeDisabled();
    await userEvent.click(within(table).getByRole('row', { name: /DT00126/ }));
    expect(within(table).getByRole('row', { selected: true })).toHaveTextContent('DT00125');
    // Held back before the browser makes it a request to close the dialog.
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    await userEvent.keyboard('{Escape}');
    // A request to close that comes another way, e.g. the back gesture of a phone, is refused.
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(screen.getByRole('dialog')).toBe(dialog);

    answer.resolve(undefined);
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('uses the partner picked among several with the tax code (P0-T06-S2)', async () => {
    const requests = answerPartners([existingPartner, otherPartner]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    const dialog = await screen.findByRole('dialog', {
      name: '2 partners already have this tax code',
    });
    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner creates no new one; the name ' +
        '"An Phat Paper Co., Ltd" is kept as another name for the partner you pick.',
    );
    // The cards of a phone: no row takes the click, the radio alone makes the pick.
    await pick(dialog, 'DT00126', 'list');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    expect(aliases).toEqual([{ id: 'pt-126', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('words the dialog for the partner picked: a name it goes by is not saved again', async () => {
    answerPartners([existingPartner, { ...otherPartner, aliases: ['AN PHAT PAPER CO., LTD'] }]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner creates no new one; the name ' +
        '"An Phat Paper Co., Ltd" is kept as another name for the partner you pick.',
    );
    await pick(dialog, 'DT00126');

    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner creates no new one.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    expect(aliases).toEqual([]);
  });

  it('saves the name for the partner picked when only another one goes by it', async () => {
    answerPartners([existingPartner, { ...otherPartner, aliases: ['AN PHAT PAPER CO., LTD'] }]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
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
