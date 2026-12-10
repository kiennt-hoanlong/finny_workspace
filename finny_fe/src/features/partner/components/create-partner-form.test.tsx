import {
  EApiErrorCode,
  EPartnerDuplicateSignal,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fin03Cells,
  inactiveDuplicateSuggestionFixture,
  internalDuplicateSuggestionFixture,
  mergedDuplicateSuggestionFixture,
  partnerFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { CreatePartnerForm } from './create-partner-form';

import type { IPartnerDuplicateSuggestion } from '@finny/shared';

/** P0-T06-S2: the partner that looks like the one typed on the form (QT-21). */
const existingSuggestion: IPartnerDuplicateSuggestion = {
  partner: {
    id: 'pt-125',
    code: 'DT00125',
    name: 'Minh An Materials Co., Ltd',
    taxCode: '0101234567',
    address: '12 Lang Ha, Dong Da, Ha Noi',
    status: EPartnerStatus.Active,
    isInternal: false,
  },
  signals: [EPartnerDuplicateSignal.TaxCode, EPartnerDuplicateSignal.SimilarName],
  matchedMerged: null,
};

/** Another partner that looks like it: the user picks one of the two. */
const otherSuggestion: IPartnerDuplicateSuggestion = {
  partner: {
    ...existingSuggestion.partner,
    id: 'pt-126',
    code: 'DT00126',
    name: 'Minh An Trading Co., Ltd',
    address: '5 Kim Ma, Ba Dinh, Ha Noi',
  },
  signals: [EPartnerDuplicateSignal.TaxCode],
  matchedMerged: null,
};

/** A partner whose name is the one typed on the form, case and spaces aside. */
const sameNameSuggestion: IPartnerDuplicateSuggestion = {
  ...otherSuggestion,
  partner: { ...otherSuggestion.partner, name: 'AN PHAT PAPER CO., LTD' },
  signals: [EPartnerDuplicateSignal.SameName],
};

/** The one message under the two credit days boxes. */
const CREDIT_DAYS_MESSAGE = 'Credit days are a whole number from 0 to 999';

/**
 * Answers the search for likely duplicates with `suggestions`, and keeps the body of every
 * search and of every `POST /partners`.
 */
const answerPartners = (suggestions: IPartnerDuplicateSuggestion[] = []) => {
  const requests = { searches: [] as unknown[], bodies: [] as unknown[] };
  server.use(
    http.post('*/partners/duplicate-suggestions', async ({ request }) => {
      requests.searches.push(await request.json());
      return HttpResponse.json(suggestions);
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
      return HttpResponse.json({ ...partnerFixture, id: params.id, aliases: [body.name] });
    }),
  );
  return requests;
};

/** QT-22 g: the partner not in use, as the backend gives it back once it is in use again. */
const { partner: inactivePartner } = inactiveDuplicateSuggestionFixture;
const reactivatedPartner = {
  ...partnerFixture,
  id: inactivePartner.id,
  code: inactivePartner.code,
  name: inactivePartner.name,
  status: EPartnerStatus.Active,
};

/**
 * Answers "Dùng lại" (`PATCH /partners/:id`), or refuses it with `failure`, and the alias that
 * follows it; keeps every request of the two, in the order they came.
 */
const answerReactivation = ({ failure }: Pick<IAliasAnswers, 'failure'> = {}) => {
  const requests: { method: string; id: unknown; body: unknown }[] = [];
  server.use(
    http.patch('*/partners/:id', async ({ request, params }) => {
      requests.push({ method: 'PATCH', id: params.id, body: await request.json() });
      if (failure) return failure();
      return HttpResponse.json(reactivatedPartner);
    }),
    http.post('*/partners/:id/aliases', async ({ request, params }) => {
      const body = (await request.json()) as { name: string };
      requests.push({ method: 'POST', id: params.id, body });
      return HttpResponse.json({ ...reactivatedPartner, aliases: [body.name] });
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

/** Fills in a supplier, saves, and gives the "Có phải là …?" dialog that comes up. */
const saveIntoDialog = async () => {
  await fillSupplier();
  await save();
  return screen.findByRole('dialog');
};

const NAME_REQUIRED = 'Enter the partner name. Fill in every required field';
const TAX_CODE_REQUIRED = 'Enter the tax code. Fill in every required field';
const TAX_CODE_FORMAT =
  'The tax code is not in a valid form. Type 10 digits or the form 0123456789-001 for an ' +
  'organization, 10 or 12 digits for an individual';
const ROLE_REQUIRED = 'No role is picked. Pick Is a customer, Is a supplier or both';
const COMPANY_REQUIRED = 'Pick the matching company. Fill in every required field';
const INTERNAL_PROMPT =
  'This tax code belongs to DT00141, a company of the group. The new partner will not be ' +
  'marked as a company of the group. Create it anyway?';
const REACTIVATE_PROMPT = 'Partner DT00140 is not in use. Use it again?';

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
    expect(requests).toEqual({ searches: [], bodies: [] });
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

  it('looks for likely duplicates, then creates the partner and opens it (P0-T06-S1)', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    // QT-21 a: what the search compares, and nothing else, which the backend would refuse.
    expect(requests.searches).toStrictEqual([
      {
        name: 'An Phat Paper Co., Ltd',
        kind: 'ORGANIZATION',
        taxCode: '0101234567',
        identityNo: null,
        phone: null,
        email: null,
      },
    ]);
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

  it('looks for likely duplicates of an individual with no tax code too (QT-21 a)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await chooseKind('Individual');
    await userEvent.type(screen.getByLabelText('ID number'), '001090012345');
    await userEvent.type(screen.getByLabelText('Phone'), ' 0243 123 4567 ');
    await userEvent.type(screen.getByLabelText('Email'), 'lan@anphat.vn');
    await fillSupplier({ taxCode: '' });
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    // The kind goes with the numbers: the ID number is compared for an individual only.
    expect(requests.searches).toStrictEqual([
      {
        name: 'An Phat Paper Co., Ltd',
        kind: 'INDIVIDUAL',
        taxCode: null,
        identityNo: '001090012345',
        phone: '0243 123 4567',
        email: 'lan@anphat.vn',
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
    expect(requests).toEqual({ searches: [], bodies: [] });
  });

  it.each([
    { taxCode: '', sent: null },
    { taxCode: 'gb 123/456', sent: 'GB 123/456' },
  ])(
    'saves a foreign organization with the tax code $taxCode, as QT-04 allows (B3)',
    async ({ taxCode, sent }) => {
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
      expect(requests.searches).toEqual([expect.objectContaining({ taxCode: sent })]);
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
    expect(requests).toEqual({ searches: [], bodies: [] });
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
    expect(requests.searches).toEqual([expect.objectContaining({ identityNo: null })]);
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
    expect(requests).toEqual({ searches: [], bodies: [] });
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

  it('shows the refusal of the search for likely duplicates, and creates nothing', async () => {
    // Create was taken away after the session was read: "Lưu" still shows, and the backend
    // refuses the search first (403).
    const requests = answerPartners();
    server.use(
      http.post('*/partners/duplicate-suggestions', () =>
        HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
      ),
    );
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(screen.getByText('You do not have permission to do this.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.bodies).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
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
    expect(requests).toEqual({ searches: [], bodies: [] });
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
    expect(requests).toEqual({ searches: [], bodies: [] });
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

  it('asks before creating a partner that looks like one already there (P0-T06-S2)', async () => {
    const requests = answerPartners([existingSuggestion]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    const dialog = await screen.findByRole('dialog', {
      name: 'Is it DT00125 Minh An Materials Co., Ltd?',
    });
    expect(dialog).toHaveAccessibleDescription(
      'The partner you typed looks like an existing one. Use that partner and no new one is ' +
        'created; the name "An Phat Paper Co., Ltd" is kept as another name for it.',
    );
    const table = within(dialog).getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'Matched on' })).toBeInTheDocument();
    const row = within(table).getByRole('row', { selected: true });
    expect(within(row).getByLabelText('Select DT00125')).toBeChecked();
    expect(within(row).getByText('DT00125')).toBeInTheDocument();
    expect(within(row).getByText('12 Lang Ha, Dong Da, Ha Noi')).toBeInTheDocument();
    expect(within(row).getByText('Tax code, Similar name')).toBeInTheDocument();
    // The card of a phone says the same on two lines (design 4.2, Mobile).
    const card = within(within(dialog).getByRole('list')).getByRole('listitem');
    expect(within(card).getByText('DT00125 · Minh An Materials Co., Ltd')).toBeInTheDocument();
    expect(
      within(card).getByText('Tax code 0101234567 · matched on Tax code, Similar name'),
    ).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Back to editing', 'No, create a new one', 'Use this partner']);
    expect(requests.bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('saves no name the partner already goes by (P0-T06-S2)', async () => {
    answerPartners([sameNameSuggestion]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    expect(dialog).toHaveAccessibleDescription(
      'The partner you typed looks like an existing one. Use that partner and no new one is ' +
        'created.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    expect(aliases).toEqual([]);
  });

  it('stays in the dialog and says why the partner could not be used', async () => {
    answerPartners([existingSuggestion]);
    answerAliases({
      failure: () => HttpResponse.json({ code: EApiErrorCode.PartnerMerged }, { status: 409 }),
    });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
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
    answerPartners([existingSuggestion, otherSuggestion]);
    const answer = Promise.withResolvers<undefined>();
    const aliases = answerAliases({
      failure: () => HttpResponse.json({}, { status: 503 }),
      hold: answer.promise,
    });
    renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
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
    answerPartners([existingSuggestion]);
    const answer = Promise.withResolvers<undefined>();
    answerAliases({ hold: answer.promise });
    const { unmount } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    await within(dialog).findByRole('button', { name: 'Saving…' });
    unmount();

    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(true);
    answer.resolve(undefined);
  });

  it('waits while "Use this partner" is saved: no button, no other pick, no Escape', async () => {
    const requests = answerPartners([existingSuggestion, otherSuggestion]);
    const answer = Promise.withResolvers<undefined>();
    const aliases = answerAliases({ hold: answer.promise });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    expect(await within(dialog).findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'No, create a new one' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Back to editing' })).toBeDisabled();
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

  it('uses the partner picked among several, the title following the pick (P0-T06-S2)', async () => {
    const requests = answerPartners([existingSuggestion, otherSuggestion]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    expect(dialog).toHaveAccessibleName('Is it DT00125 Minh An Materials Co., Ltd?');
    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner creates no new one; the name ' +
        '"An Phat Paper Co., Ltd" is kept as another name for the partner you pick.',
    );
    // The cards of a phone: no row takes the click, the radio alone makes the pick.
    await pick(dialog, 'DT00126', 'list');
    expect(dialog).toHaveAccessibleName('Is it DT00126 Minh An Trading Co., Ltd?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    expect(aliases).toEqual([{ id: 'pt-126', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('words the dialog for the partner picked: a name it goes by is not saved again', async () => {
    answerPartners([existingSuggestion, sameNameSuggestion]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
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
    answerPartners([existingSuggestion, sameNameSuggestion]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
  });

  it('creates the partner on "No, create a new one", apart from each one offered (QT-22 f)', async () => {
    const requests = answerPartners([existingSuggestion, otherSuggestion]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'No, create a new one' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.bodies).toHaveLength(1);
    expect(requests.bodies[0]).toMatchObject({
      code: 'NCC0001',
      taxCode: '0101234567',
      notDuplicateOfIds: ['pt-125', 'pt-126'],
    });
  });

  it('goes back to the form as it was typed on "Back to editing" (QT-22 a)', async () => {
    const requests = answerPartners([existingSuggestion]);
    const aliases = answerAliases();
    renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Back to editing' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Partner name')).toHaveValue('An Phat Paper Co., Ltd');
    expect(screen.getByLabelText('Tax code')).toHaveValue('0101234567');
    expect(requests.bodies).toEqual([]);
    expect(aliases).toEqual([]);
    await save();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(requests.searches).toHaveLength(2);
  });

  it('goes back to the form on Escape, and asks again on the next save', async () => {
    const requests = answerPartners([existingSuggestion]);
    renderWithProviders(<CreatePartnerForm />);

    await saveIntoDialog();
    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await save();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(requests.searches).toHaveLength(2);
    expect(requests.bodies).toEqual([]);
  });

  it('names the merged partner that matched, and a partner not in use (QT-21 f, g)', async () => {
    answerPartners([mergedDuplicateSuggestionFixture, inactiveDuplicateSuggestionFixture]);
    renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();

    const table = within(dialog).getByRole('table');
    const merged = within(table).getByRole('row', { name: /DT00142/ });
    expect(
      within(merged).getByText('matched DT00131, which was merged into this partner'),
    ).toBeInTheDocument();
    expect(within(merged).getByText('Email')).toBeInTheDocument();
    const inactive = within(table).getByRole('row', { name: /DT00140/ });
    expect(
      within(inactive).getByText('Công ty TNHH Vật tư Minh An (not in use)'),
    ).toBeInTheDocument();
    const cards = within(dialog).getByRole('list');
    expect(
      within(cards).getByText('DT00140 · Công ty TNHH Vật tư Minh An (not in use)'),
    ).toBeInTheDocument();
    expect(
      within(cards).getByText('matched DT00131, which was merged into this partner'),
    ).toBeInTheDocument();
  });

  it('asks before creating beside a company of the group with the tax code (QT-22 d)', async () => {
    const requests = answerPartners([internalDuplicateSuggestionFixture]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'No, create a new one' }));

    // "Hủy": back to the dialog, nothing sent.
    const prompt = await screen.findByRole('dialog', { name: INTERNAL_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(requests.bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'No, create a new one' }));
    const again = await screen.findByRole('dialog', { name: INTERNAL_PROMPT });
    await userEvent.click(within(again).getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.bodies).toEqual([expect.objectContaining({ notDuplicateOfIds: ['pt-141'] })]);
  });

  it('creates the partner unmarked on "Create" of QT-22 d, though the form marked it', async () => {
    const requests = answerPartners([internalDuplicateSuggestionFixture]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await pickInternalCompany('Mindra Co., Ltd');
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'No, create a new one' }));
    const prompt = await screen.findByRole('dialog', { name: INTERNAL_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Create' }));

    // As the question said: the new partner is not a company of the group.
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(requests.bodies).toEqual([
      expect.objectContaining({ internalCompanyId: null, notDuplicateOfIds: ['pt-141'] }),
    ]);
  });

  it('asks nothing more of a company of the group that matched another way', async () => {
    const requests = answerPartners([
      { ...internalDuplicateSuggestionFixture, signals: [EPartnerDuplicateSignal.SameName] },
    ]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await pickInternalCompany('Mindra Co., Ltd');
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'No, create a new one' }));

    // No question was asked: the company the form picked stays.
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(requests.bodies).toEqual([
      expect.objectContaining({ internalCompanyId: 'co-mindra', notDuplicateOfIds: ['pt-141'] }),
    ]);
  });

  it('uses a partner not in use again first, for whoever may (QT-22 g)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Delete));
    const requests = answerPartners([inactiveDuplicateSuggestionFixture]);
    const sent = answerReactivation();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    // "Hủy": back to the dialog, nothing sent.
    const prompt = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(sent).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    const again = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(again).getByRole('button', { name: 'Use again' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-140'));
    // The status alone: with another field the backend would ask for the Update cell too.
    expect(sent).toEqual([
      { method: 'PATCH', id: 'pt-140', body: { status: 'ACTIVE' } },
      { method: 'POST', id: 'pt-140', body: { name: 'An Phat Paper Co., Ltd' } },
    ]);
    expect(requests.bodies).toEqual([]);
  });

  it('keeps the question open and says why the partner could not be used again', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Delete));
    answerPartners([inactiveDuplicateSuggestionFixture]);
    const sent = answerReactivation({
      failure: () => HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
    });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    const prompt = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Use again' }));

    const alert = await within(prompt).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent('You do not have permission to do this.');
    expect(within(prompt).getByRole('button', { name: 'Use again' })).toBeEnabled();
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(sent).toEqual([{ method: 'PATCH', id: 'pt-140', body: { status: 'ACTIVE' } }]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('sends nothing for a partner not in use that the user may not use again (QT-22 g)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    const requests = answerPartners([inactiveDuplicateSuggestionFixture, existingSuggestion]);
    const sent = answerReactivation();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent(
      'Partner DT00140 is not in use. Ask an accountant to use it again',
    );
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);
    expect(sent).toEqual([]);
    expect(requests.bodies).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
    // The message is about DT00140: it goes with another pick.
    await pick(dialog, 'DT00125');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('creates nothing when the search fails, and says why', async () => {
    const requests = answerPartners();
    server.use(
      http.post('*/partners/duplicate-suggestions', () => HttpResponse.json({}, { status: 503 })),
    );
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
