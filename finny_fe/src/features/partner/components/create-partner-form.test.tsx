import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  EPartnerDuplicateSignal,
  EPartnerKind,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import {
  answerAliases,
  answerCodeChecks,
  answerPartners,
  answerPartnerUpdates,
  fin03Cells,
  inactiveDuplicateSuggestionFixture,
  internalDuplicateSuggestionFixture,
  mergedDuplicateSuggestionFixture,
  partnerFixture,
  pickSuggestion,
  refusePartner,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  withSavedAlias,
} from '@/test-utils';

import { partnerKeys } from '../queries';
import { CreatePartnerForm } from './create-partner-form';

import type { IPartner, IPartnerDuplicateSuggestion } from '@finny/shared';

import type { IPartnerAnswers } from '@/test-utils';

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

/** QT-22 g: the partner not in use, as the backend gives it back once it is in use again. */
const { partner: inactivePartner } = inactiveDuplicateSuggestionFixture;
const reactivatedPartner: IPartner = {
  ...partnerFixture,
  id: inactivePartner.id,
  code: inactivePartner.code,
  name: inactivePartner.name,
  status: EPartnerStatus.Active,
};

/**
 * Answers "Dùng lại" (`PATCH /partners/:id`) with `partner`, or refuses it with `failure`, and the
 * alias that follows it; keeps every request of the two, in the order they came. A "Bổ sung" that
 * follows is a `PATCH` too, kept in the same order.
 */
const answerReactivation = ({
  failure,
  partner = reactivatedPartner,
}: Pick<IPartnerAnswers, 'failure'> & { partner?: IPartner } = {}) => {
  const requests: { method: string; id: unknown; body: unknown }[] = [];
  server.use(
    http.patch('*/partners/:id', async ({ request, params }) => {
      requests.push({ method: 'PATCH', id: params.id, body: await request.json() });
      if (failure) return failure();
      return HttpResponse.json(partner);
    }),
    http.post('*/partners/:id/aliases', async ({ request, params }) => {
      const body = (await request.json()) as { name: string };
      requests.push({ method: 'POST', id: params.id, body });
      return HttpResponse.json(withSavedAlias(partner, body.name));
    }),
  );
  return requests;
};

/** QT-22 c: when the server last saved the partner used, as the answer to its new name says. */
const READ_AT = '2026-12-09T08:30:00.000Z';

/** DT00125 as the server answers the name kept for it: it has no tax code yet (QT-22 c). */
const partnerWithoutTaxCode: Partial<IPartner> = {
  code: existingSuggestion.partner.code,
  name: existingSuggestion.partner.name,
  taxCode: null,
  address: existingSuggestion.partner.address,
  updatedAt: READ_AT,
};

/** Answers "Bổ sung" with the partner; see `answerPartnerUpdates`. */
const answerSupplement = (answers: Omit<IPartnerAnswers, 'partner'> = {}) =>
  answerPartnerUpdates({ ...answers, partner: partnerWithoutTaxCode });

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

/** Refuses the next "Dùng đối tác này": the partner was stopped since it was offered (QT-22 g). */
const refuseStoppedPartner = () => {
  server.use(
    http.post('*/partners/:id/aliases', refusePartner(EApiErrorCode.PartnerInactive, 409), {
      once: true,
    }),
  );
};

/** Answers `POST /partners` with the refusal `code` of the backend. */
const refuseCreation = (code: EApiErrorCode, status = 400) => {
  server.use(http.post('*/partners', () => HttpResponse.json({ code }, { status })));
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

/** Every message on the screen: under a box, or in the callout of a failed save. */
const listMessages = () => screen.queryAllByRole('alert').map(({ textContent }) => textContent);

/** Fills in a supplier, saves, and gives the "Có phải là …?" dialog that comes up. */
const saveIntoDialog = async () => {
  await fillSupplier();
  await save();
  return screen.findByRole('dialog');
};

const NAME_REQUIRED = 'The partner name is missing. Enter it';
const TAX_CODE_REQUIRED = 'The tax code is missing. Enter it';
const TAX_CODE_FORMAT =
  'The tax code is not in a valid form. Type 10 digits or the form 0123456789-001 for an ' +
  'organization, 10 or 12 digits for an individual';
const ROLE_REQUIRED = 'No role is picked. Pick Is a customer, Is a supplier or both';
const COMPANY_REQUIRED = 'The matching company is missing. Pick it';
const CODE_TAKEN = 'Partner code NCC0001 already exists. Enter another partner code';
const CODE_FORMAT = 'Partner code holds only unaccented letters, digits and - _ . Enter it again';
const EMAIL_FORMAT = 'The email is not in the right format. Enter it like ketoan@congty.vn';
const IDENTITY_NO_FORMAT = 'An ID number has only digits and unaccented letters';
const INTERNAL_PROMPT =
  'This tax code belongs to DT00141, a group company. The new partner will not be marked as a ' +
  'group company. Add it anyway?';
const REACTIVATE_PROMPT = 'Partner DT00140 is inactive. Use it again?';
const SUPPLEMENT_TITLE = 'Fill in the missing details?';
/** "Không phải, thêm đối tác mới" of the "Có phải là …?" dialog. */
const ADD_NEW = 'No, add a new partner';
/** "Sửa lại" of the same dialog. */
const EDIT_AGAIN = 'Edit again';
const LEAVE_QUESTION = 'Unsaved data will be lost. Leave anyway?';
/** An address typed on the form, which the partner used may lack (QT-22 c). */
const TYPED_ADDRESS = '8 Trang Tien, Hoan Kiem, Ha Noi';

/** Uses the partner the "Có phải là …?" dialog offers, and gives the question of QT-22 c. */
const saveIntoSupplementQuestion = async () => {
  const dialog = await saveIntoDialog();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
  return screen.findByRole('dialog', { name: SUPPLEMENT_TITLE });
};

beforeAll(stubModalDialogs);

describe('CreatePartnerForm', () => {
  it('opens with the cursor in its first box, the code, and "Tổ chức" picked (UC 4.2 step 2)', async () => {
    renderWithProviders(<CreatePartnerForm />, { locale: 'vi' });

    const code = screen.getByLabelText('Mã đối tác');
    await waitFor(() => expect(code).toHaveFocus());
    expect(code).toHaveValue('');
    expect(code).toHaveAttribute(
      'placeholder',
      'Để trống để tự cấp, hoặc gõ mã đang dùng bên MISA',
    );
    expect(screen.getByRole('combobox', { name: 'Loại đối tác' })).toHaveTextContent('Tổ chức');
  });

  it('marks every required box left empty, says why at the first one, and sends nothing (5a)', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);
    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));

    await save();

    const name = screen.getByLabelText('Partner name');
    expect(await screen.findByText(NAME_REQUIRED)).toBeInTheDocument();
    expect(listMessages()).toEqual([NAME_REQUIRED]);
    expect(name).toBeInvalid();
    expect(name).toHaveFocus();
    expect(screen.getByLabelText('Tax code')).toBeInvalid();
    expect(screen.getByRole('combobox', { name: 'Matching company' })).toBeInvalid();
    // The role is the next check (5b): the boxes left empty are told of alone.
    expect(screen.getByLabelText('Is a customer')).toBeValid();
    expect(screen.getByLabelText('Is a supplier')).toBeValid();
    // The code may stay empty: the backend gives the next DT code when it saves (QT-02).
    expect(screen.getByLabelText('Partner code')).toBeValid();
    expect(requests).toEqual({ searches: [], bodies: [] });
    expect(router.state.location.pathname).toBe('/');
  });

  it('tells one thing per "Lưu": what is left empty, then the email (BA-Q-085)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />, { locale: 'vi' });
    const name = screen.getByLabelText('Tên đối tác');
    const taxCode = screen.getByLabelText('Mã số thuế');
    const email = screen.getByLabelText('Email');
    await userEvent.click(screen.getByLabelText('Là khách hàng'));
    await userEvent.type(email, 'ketoan.congty');

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() =>
      expect(listMessages()).toEqual(['Chưa nhập Tên đối tác. Hãy nhập Tên đối tác']),
    );
    expect(name).toBeInvalid();
    expect(taxCode).toBeInvalid();
    expect(email).toHaveAttribute('aria-invalid', 'false');

    // The box still wrong says why once the first one is right.
    await userEvent.type(name, 'Cty Minh An');
    expect(listMessages()).toEqual(['Chưa nhập Mã số thuế. Hãy nhập Mã số thuế']);
    await userEvent.type(taxCode, '0101234567');
    expect(listMessages()).toEqual([]);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() =>
      expect(listMessages()).toEqual([
        'Email không đúng định dạng. Hãy nhập dạng ketoan@congty.vn',
      ]),
    );
    expect(email).toBeInvalid();
    expect(email).toHaveFocus();
    expect(name).toBeValid();
    expect(taxCode).toBeValid();
    expect(requests).toEqual({ searches: [], bodies: [] });
  });

  it('checks the role, the code, the form of the values, then the likely duplicates (5b to 5e)', async () => {
    const requests = answerPartners([existingSuggestion]);
    const asked = answerCodeChecks(['NCC0001']);
    renderWithProviders(<CreatePartnerForm />);
    const code = screen.getByLabelText('Partner code');
    const email = screen.getByLabelText('Email');
    await userEvent.type(code, 'ncc0001');
    await userEvent.type(screen.getByLabelText('Partner name'), 'An Phat Paper Co., Ltd');
    await userEvent.type(screen.getByLabelText('Tax code'), '0101234567');
    await userEvent.type(email, 'ketoan.congty');

    await save();
    await waitFor(() => expect(listMessages()).toEqual([ROLE_REQUIRED]));
    const roles = [screen.getByLabelText('Is a customer'), screen.getByLabelText('Is a supplier')];
    roles.forEach((role) => {
      expect(role).toBeInvalid();
    });
    expect(asked).toEqual([]);

    await userEvent.click(screen.getByLabelText('Is a supplier'));
    expect(listMessages()).toEqual([]);
    roles.forEach((role) => {
      expect(role).toBeValid();
    });
    await save();
    await waitFor(() => expect(listMessages()).toEqual([CODE_TAKEN]));
    expect(code).toBeInvalid();
    expect(code).toHaveFocus();
    expect(email).toHaveAttribute('aria-invalid', 'false');
    expect(asked).toEqual(['NCC0001']);

    await userEvent.type(code, '{Backspace}2');
    expect(listMessages()).toEqual([]);
    await save();
    await waitFor(() => expect(listMessages()).toEqual([EMAIL_FORMAT]));
    expect(email).toBeInvalid();
    expect(email).toHaveFocus();
    expect(requests.searches).toEqual([]);

    await userEvent.type(email, '{Control>}a{/Control}{Backspace}ketoan@congty.vn');
    await save();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(listMessages()).toEqual([]);
    expect(asked).toEqual(['NCC0001', 'NCC0002', 'NCC0002']);
    expect(requests.bodies).toEqual([]);
  });

  it('says why at the first wrong box of table 4.2, not at the first one on the page', async () => {
    answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    await chooseKind('Individual');
    // "Số giấy tờ" is field 16, shown above the email, which is field 12.
    const identityNo = screen.getByLabelText('ID number');
    const email = screen.getByLabelText('Email');
    await userEvent.type(identityNo, 'B-1234567');
    await userEvent.type(email, 'ketoan.congty');
    await fillSupplier({ taxCode: '' });

    await save();

    await waitFor(() => expect(listMessages()).toEqual([EMAIL_FORMAT]));
    expect(email).toHaveFocus();
    expect(identityNo).toBeInvalid();
    await userEvent.clear(email);
    expect(listMessages()).toEqual([IDENTITY_NO_FORMAT]);
  });

  it('keeps the roles marked while a box of an earlier step says why', async () => {
    answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    const name = screen.getByLabelText('Partner name');
    await userEvent.type(name, 'An Phat Paper Co., Ltd');
    await userEvent.type(screen.getByLabelText('Tax code'), '0101234567');
    await save();
    await waitFor(() => expect(listMessages()).toEqual([ROLE_REQUIRED]));

    await userEvent.clear(name);

    expect(listMessages()).toEqual([NAME_REQUIRED]);
    expect(screen.getByLabelText('Is a customer')).toBeInvalid();
    expect(screen.getByLabelText('Is a supplier')).toBeInvalid();
  });

  it('forgets the matching company left out once "Công ty trong nhóm" is unticked', async () => {
    answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    const internal = screen.getByLabelText('The partner is another company of the group');
    await fillSupplier();
    await userEvent.click(internal);
    await save();
    await waitFor(() => expect(listMessages()).toEqual([COMPANY_REQUIRED]));

    await userEvent.click(internal);
    expect(listMessages()).toEqual([]);
    await userEvent.type(screen.getByLabelText('Email'), 'ketoan.congty');

    // The box that is gone would keep the message to itself: 5a comes before 5d.
    expect(listMessages()).toEqual([EMAIL_FORMAT]);
  });

  it('sends nothing typed while the code is asked about: it waits for the next "Lưu"', async () => {
    const requests = answerPartners();
    const answer = Promise.withResolvers<undefined>();
    const asked = answerCodeChecks([], answer.promise);
    renderWithProviders(<CreatePartnerForm />);
    await fillSupplier();

    await save();
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Partner code'), '{Backspace}{Backspace}');
    answer.resolve(undefined);

    expect(await screen.findByRole('button', { name: 'Save' })).toBeEnabled();
    expect(requests).toEqual({ searches: [], bodies: [] });
    expect(listMessages()).toEqual([]);

    await save();
    await waitFor(() => expect(requests.bodies).toMatchObject([{ code: 'NCC00' }]));
    expect(asked).toEqual(['NCC0001', 'NCC00']);
  });

  it('goes on when it cannot ask about the code: the backend checks it again on the save', async () => {
    const requests = answerPartners();
    server.use(http.get('*/partners/code-check', () => HttpResponse.json({}, { status: 503 })));
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(listMessages()).toEqual([]);
  });

  it('drops what the save before failed on once "Lưu" finds a box wrong', async () => {
    answerPartners();
    server.use(http.post('*/partners', () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(<CreatePartnerForm />);
    await fillSupplier();
    await save();
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Partner name'));
    await save();

    await waitFor(() => expect(listMessages()).toEqual([NAME_REQUIRED]));
  });

  it('drops what the save before failed on as soon as "Lưu" asks about the code', async () => {
    answerPartners();
    server.use(http.post('*/partners', () => HttpResponse.json({}, { status: 500 })));
    renderWithProviders(<CreatePartnerForm />);
    await fillSupplier();
    await save();
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();

    const answer = Promise.withResolvers<undefined>();
    answerCodeChecks([], answer.promise);
    await save();

    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(listMessages()).toEqual([]);
    answer.resolve(undefined);
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
  });

  it('lets an individual go without a tax code, and one role is enough', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    await userEvent.type(screen.getByLabelText('Partner name'), 'Nguyễn Văn Bình');
    await save();
    expect(await screen.findByText(TAX_CODE_REQUIRED)).toBeInTheDocument();

    await chooseKind('Individual');
    await waitFor(() => expect(screen.queryByText(TAX_CODE_REQUIRED)).not.toBeInTheDocument());
    expect(screen.getByLabelText('Tax code')).not.toBeRequired();
    await save();
    expect(await screen.findByText(ROLE_REQUIRED)).toBeInTheDocument();
    expect(requests.bodies).toEqual([]);

    await userEvent.click(screen.getByLabelText('Is a supplier'));
    await waitFor(() => expect(screen.queryByText(ROLE_REQUIRED)).not.toBeInTheDocument());
    await save();
    await waitFor(() => expect(requests.bodies).toHaveLength(1));
  });

  it('looks for likely duplicates, then creates the partner, says so and opens it (P0-T06-S1)', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    // Nothing asks about the form it leaves: it is saved.
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.getByText(`Partner ${partnerFixture.code} added`)).toBeInTheDocument();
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
        groupIds: [],
        note: null,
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
    expect(code).toHaveAttribute(
      'placeholder',
      'Leave empty to have one assigned, or type the code used in MISA',
    );
    expect(code).toHaveAccessibleDescription('Up to 30 characters');

    await fillSupplier({ code: '' });
    await save();

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({ code: null });
  });

  it('takes a code of 30 characters, and says that a longer one pasted was cut (5c)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />, { locale: 'vi' });
    const code = screen.getByLabelText('Mã đối tác');

    await userEvent.click(code);
    await userEvent.paste(`NCC${'0'.repeat(28)}`);

    const cut = `NCC${'0'.repeat(27)}`;
    expect(code).toHaveValue(cut);
    expect(
      await screen.findByText('Mã đối tác tối đa 30 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
    expect(code).toBeValid();

    await userEvent.type(screen.getByLabelText('Tên đối tác'), 'Cty Minh An');
    await userEvent.type(screen.getByLabelText('Mã số thuế'), '0101234567');
    await userEvent.click(screen.getByLabelText('Là nhà cung cấp'));
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    expect(requests.bodies[0]).toMatchObject({ code: cut });
  });

  it('takes no character typed that no code may have, and refuses one pasted in (5d)', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);
    const code = screen.getByLabelText('Partner code');

    await userEvent.type(code, 'NCC đ-0/1');
    expect(code).toHaveValue('NCC-01');
    await userEvent.clear(code);
    await userEvent.paste('NCC 01');
    await fillSupplier({ code: '' });
    await save();

    expect(await screen.findByText(CODE_FORMAT)).toBeInTheDocument();
    expect(code).toHaveValue('NCC 01');
    expect(code).toHaveFocus();
    expect(requests).toEqual({ searches: [], bodies: [] });
  });

  it.each([
    { label: 'Email', box: 'Email', max: 255 },
    { label: 'Số giấy tờ', box: 'ID number', max: 20 },
  ])(
    'cuts a paste over the $max characters of "$label", and says so (MSG-CHUNG-20)',
    async ({ box, max }) => {
      renderWithProviders(<CreatePartnerForm />);
      await chooseKind('Individual');
      const field = screen.getByLabelText(box);

      await userEvent.click(field);
      await userEvent.paste('1'.repeat(max + 1));

      expect(field).toHaveValue('1'.repeat(max));
      expect(
        await screen.findByText(
          `${box} takes at most ${max} characters, the rest was cut off. Please check it`,
        ),
      ).toBeInTheDocument();
    },
  );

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

    expect(await screen.findByText(IDENTITY_NO_FORMAT)).toBeInTheDocument();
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
    expect(
      screen.getByText('You do not have permission to do this. Contact your administrator'),
    ).toBeInTheDocument();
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
    expect(
      screen.getByText('You do not have permission to do this. Contact your administrator'),
    ).toBeInTheDocument();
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

  it('says why the companies of the group could not be listed, and reads them again', async () => {
    let isDown = true;
    server.use(http.get('*/internal-companies', () => (isDown ? HttpResponse.error() : undefined)));
    renderWithProviders(<CreatePartnerForm />);
    await userEvent.type(screen.getByLabelText('Partner name'), 'Minh An');

    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));

    // MSG-CHUNG-35: nothing was being saved.
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect to Finny. Check the network, then press Reload',
    );
    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await userEvent.click(screen.getByRole('combobox', { name: 'Matching company' }));
    expect(screen.getByRole('option', { name: 'Mindra Co., Ltd' })).toBeInTheDocument();
    expect(screen.getByLabelText('Partner name')).toHaveValue('Minh An');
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
    const message = `${boxes.wrong} credit days must be from 0 to 999. Enter them again`;
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    const right = screen.getByLabelText(boxes.right);
    const wrong = screen.getByLabelText(boxes.wrong);
    await userEvent.type(right, '999');
    await userEvent.type(wrong, '1000');
    await save();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(wrong).toBeInvalid();
    expect(wrong).toHaveAccessibleDescription(message);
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
    expect(
      await screen.findAllByText(
        'Credit days must be a whole number of 0 or more. Enter them again',
      ),
    ).toHaveLength(1);
    expect(receivable).toHaveValue('1,5');
    expect(payable).toHaveValue('7.5');
    expect(receivable).toBeInvalid();
    expect(payable).toBeInvalid();
    expect(receivable).toHaveFocus();
    expect(requests).toEqual({ searches: [], bodies: [] });
  });

  it('tells a negative number of days in the words of UC 4.2 5d, and takes no letter typed', async () => {
    const requests = answerPartners();
    renderWithProviders(<CreatePartnerForm />, { locale: 'vi' });
    await userEvent.type(await screen.findByLabelText(/^Tên đối tác/), 'Công ty A');
    await userEvent.type(screen.getByLabelText(/^Mã số thuế/), '0101234567');
    await userEvent.click(screen.getByLabelText('Là khách hàng'));
    const receivable = screen.getByLabelText('Phải thu');

    await userEvent.type(receivable, '3a0b');
    expect(receivable).toHaveValue('30');
    await userEvent.clear(receivable);
    await userEvent.type(receivable, '-30');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText('Số ngày được nợ Phải thu không được âm. Hãy nhập số từ 0 trở lên'),
    ).toBeInTheDocument();
    expect(receivable).toHaveFocus();
    expect(requests).toEqual({ searches: [], bodies: [] });
  });

  it('says at the code field that another partner took the code meanwhile (P0-T06-S1, 5c)', async () => {
    answerPartners();
    refuseCreation(EApiErrorCode.PartnerCodeTaken, 409);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier({ taxCode: '0309876543' });
    await save();

    expect(await screen.findByText(CODE_TAKEN)).toBeInTheDocument();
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
        'added; the name "An Phat Paper Co., Ltd" is kept as another name for it.',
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
    ).toEqual([EDIT_AGAIN, ADD_NEW, 'Use this partner']);
    expect(requests.bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('says no name is kept when the partner goes by it, and leaves that to the backend (P0-T06-S2)', async () => {
    answerPartners([sameNameSuggestion]);
    const aliases = answerAliases();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    expect(dialog).toHaveAccessibleDescription(
      'The partner you typed looks like an existing one. Use that partner and no new one is ' +
        'added.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    // Sent all the same: the backend saves no name the partner goes by (QT-22 b), and answers
    // with the partner, which the question of QT-22 c reads.
    expect(aliases).toEqual([{ id: 'pt-126', body: { name: 'An Phat Paper Co., Ltd' } }]);
  });

  it('stays in the dialog and says why the partner could not be used', async () => {
    answerPartners([existingSuggestion]);
    answerAliases({
      failure: refusePartner(EApiErrorCode.PartnerMerged, 409, ['DT00125', 'DT00020']),
    });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent(
      'Partner DT00125 is Merged, so it cannot be used. Use the partner kept, DT00020',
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
    await pickSuggestion(dialog, 'DT00126');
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
    await pickSuggestion(dialog, 'DT00125');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    await pickSuggestion(dialog, 'DT00126');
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
    expect(within(dialog).getByRole('button', { name: ADD_NEW })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: EDIT_AGAIN })).toBeDisabled();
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
    const aliases = answerAliases({ partner: { code: 'DT00126' } });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    expect(dialog).toHaveAccessibleName('Is it DT00125 Minh An Materials Co., Ltd?');
    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner adds no new one; the name ' +
        '"An Phat Paper Co., Ltd" is kept as another name for the partner you pick.',
    );
    // The cards of a phone: no row takes the click, the radio alone makes the pick.
    await pickSuggestion(dialog, 'DT00126', 'list');
    expect(dialog).toHaveAccessibleName('Is it DT00126 Minh An Trading Co., Ltd?');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    expect(aliases).toEqual([{ id: 'pt-126', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(requests.bodies).toEqual([]);
    expect(
      screen.getByText('Used DT00126. The name An Phat Paper Co., Ltd is kept as another name'),
    ).toBeInTheDocument();
  });

  it('words the dialog for the partner picked: a name it goes by is not saved again', async () => {
    // DT00126 goes by it as another of its names, which the dialog does not list.
    answerPartners([
      existingSuggestion,
      { ...otherSuggestion, signals: [EPartnerDuplicateSignal.SameName] },
    ]);
    const aliases = answerAliases({ partner: { code: 'DT00126' }, isKnownName: true });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner adds no new one; the name ' +
        '"An Phat Paper Co., Ltd" is kept as another name for the partner you pick.',
    );
    await pickSuggestion(dialog, 'DT00126');

    expect(dialog).toHaveAccessibleDescription(
      'Pick the partner to use. Using an existing partner adds no new one.',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-126'));
    // The backend keeps the name as nothing new (QT-22 b), and the user is told of the partner alone.
    expect(aliases).toEqual([{ id: 'pt-126', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(screen.getByText('Used DT00126')).toBeInTheDocument();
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

  it('creates the partner on "No, add a new partner", apart from each one offered (QT-22 f)', async () => {
    const requests = answerPartners([existingSuggestion, otherSuggestion]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: ADD_NEW }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.bodies).toHaveLength(1);
    expect(requests.bodies[0]).toMatchObject({
      code: 'NCC0001',
      taxCode: '0101234567',
      notDuplicateOfIds: ['pt-125', 'pt-126'],
    });
  });

  it('goes back to the form as it was typed on "Edit again" (QT-22 a)', async () => {
    const requests = answerPartners([existingSuggestion]);
    const aliases = answerAliases();
    renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: EDIT_AGAIN }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Partner name')).toHaveValue('An Phat Paper Co., Ltd');
    expect(screen.getByLabelText('Tax code')).toHaveValue('0101234567');
    expect(requests.bodies).toEqual([]);
    expect(aliases).toEqual([]);
    await save();
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(requests.searches).toHaveLength(2);
  });

  it('tells no more of an earlier save that failed, back from the dialog on "Edit again"', async () => {
    answerPartners();
    refuseCreation(EApiErrorCode.PermissionDenied, 403);
    renderWithProviders(<CreatePartnerForm />);
    await fillSupplier();
    await save();
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();

    answerPartners([existingSuggestion]);
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: EDIT_AGAIN }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(listMessages()).toEqual([]);
  });

  it('offers a partner refused before anew on the next save, once the new one was refused too', async () => {
    answerPartners([existingSuggestion]);
    answerAliases({ failure: refusePartner(EApiErrorCode.PermissionDenied, 403) });
    renderWithProviders(<CreatePartnerForm />);
    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    await within(dialog).findByRole('alert');
    refuseCreation(EApiErrorCode.PermissionDenied, 403);
    await userEvent.click(within(dialog).getByRole('button', { name: ADD_NEW }));
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();

    await save();

    const next = await screen.findByRole('dialog');
    expect(within(next).queryByRole('alert')).not.toBeInTheDocument();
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
      within(inactive).getByText('Công ty TNHH Vật tư Minh An (Inactive)'),
    ).toBeInTheDocument();
    const cards = within(dialog).getByRole('list');
    expect(
      within(cards).getByText('DT00140 · Công ty TNHH Vật tư Minh An (Inactive)'),
    ).toBeInTheDocument();
    expect(
      within(cards).getByText('matched DT00131, which was merged into this partner'),
    ).toBeInTheDocument();
  });

  it('asks before creating beside a company of the group with the tax code (QT-22 d)', async () => {
    const requests = answerPartners([internalDuplicateSuggestionFixture]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: ADD_NEW }));

    // "Xem lại đối tác trùng": back to the dialog, nothing sent.
    const prompt = await screen.findByRole('dialog', { name: INTERNAL_PROMPT });
    await userEvent.click(
      within(prompt).getByRole('button', { name: 'Back to the duplicate partners' }),
    );
    expect(screen.getByRole('dialog')).toBe(dialog);
    expect(requests.bodies).toEqual([]);

    await userEvent.click(within(dialog).getByRole('button', { name: ADD_NEW }));
    const again = await screen.findByRole('dialog', { name: INTERNAL_PROMPT });
    await userEvent.click(within(again).getByRole('button', { name: 'Add anyway' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(requests.bodies).toEqual([expect.objectContaining({ notDuplicateOfIds: ['pt-141'] })]);
  });

  it('creates the partner unmarked on "Add anyway" of QT-22 d, though the form marked it', async () => {
    const requests = answerPartners([internalDuplicateSuggestionFixture]);
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await pickInternalCompany('Mindra Co., Ltd');
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: ADD_NEW }));
    const prompt = await screen.findByRole('dialog', { name: INTERNAL_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Add anyway' }));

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
    await userEvent.click(within(dialog).getByRole('button', { name: ADD_NEW }));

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

    // "Không": back to the dialog, nothing sent.
    const prompt = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'No' }));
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

  it('holds "Use again" through both of its requests: no button, no Escape', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Delete));
    answerPartners([inactiveDuplicateSuggestionFixture]);
    const reactivated = Promise.withResolvers<undefined>();
    const named = Promise.withResolvers<undefined>();
    const updates = answerPartnerUpdates({ hold: reactivated.promise });
    const aliases = answerAliases({ hold: named.promise });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    const prompt = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Use again' }));

    const expectHeld = async () => {
      expect(await within(prompt).findByRole('button', { name: 'Saving…' })).toBeDisabled();
      expect(within(prompt).getByRole('button', { name: 'No' })).toBeDisabled();
      expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    };
    await expectHeld();
    reactivated.resolve(undefined);
    await waitFor(() => expect(aliases).toHaveLength(1));
    await expectHeld();
    named.resolve(undefined);
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-140'));
    expect(updates).toHaveLength(1);
  });

  it('asks to use a partner stopped since it was offered again, then uses it (QT-22 g)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Delete));
    const requests = answerPartners([existingSuggestion]);
    const sent = answerReactivation({ partner: { ...reactivatedPartner, id: 'pt-125' } });
    refuseStoppedPartner();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const prompt = await screen.findByRole('dialog', {
      name: 'Partner DT00125 is inactive. Use it again?',
    });
    // The question tells it all.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    await userEvent.click(within(prompt).getByRole('button', { name: 'Use again' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(sent).toEqual([
      { method: 'PATCH', id: 'pt-125', body: { status: 'ACTIVE' } },
      { method: 'POST', id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } },
    ]);
    expect(requests.bodies).toEqual([]);
  });

  it('sends whoever may not use a partner stopped since again to an accountant (QT-22 g)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    refuseStoppedPartner();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent(
      'Partner DT00125 is inactive. Ask an accountant to make it active again',
    );
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);
    expect(router.state.location.pathname).toBe('/');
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
    expect(alert).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
    expect(within(prompt).getByRole('button', { name: 'Use again' })).toBeEnabled();
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    expect(sent).toEqual([{ method: 'PATCH', id: 'pt-140', body: { status: 'ACTIVE' } }]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('sends nothing for a partner not in use that the user may not use again (QT-22 g)', async () => {
    // Update without Delete: QT-22 g stops it before the question of QT-22 c, which never comes.
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    const requests = answerPartners([inactiveDuplicateSuggestionFixture, existingSuggestion]);
    const sent = answerReactivation({ partner: { ...reactivatedPartner, taxCode: null } });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('This partner could not be used');
    expect(alert).toHaveTextContent(
      'Partner DT00140 is inactive. Ask an accountant to make it active again',
    );
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);
    expect(screen.queryByRole('dialog', { name: SUPPLEMENT_TITLE })).not.toBeInTheDocument();
    expect(sent).toEqual([]);
    expect(requests.bodies).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
    // The message is about DT00140: it goes with another pick.
    await pickSuggestion(dialog, 'DT00125');
    expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the name typed as another name for a user with Create alone, and asks nothing more (QT-22 b, c)', async () => {
    // UC 4.2, Kiểm thêm 2: the partner lacks the address typed, but only Update may fill it in.
    signInWith(fin03Cells(EPermissionAction.Create));
    const requests = answerPartners([
      { ...existingSuggestion, partner: { ...existingSuggestion.partner, address: null } },
    ]);
    const aliases = answerAliases({
      partner: { ...partnerWithoutTaxCode, taxCode: '0101234567', address: null },
    });
    const supplements = answerSupplement();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await userEvent.type(screen.getByLabelText('Address'), TYPED_ADDRESS);
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(screen.queryByRole('dialog', { name: SUPPLEMENT_TITLE })).not.toBeInTheDocument();
    expect(supplements).toEqual([]);
    expect(requests.bodies).toEqual([]);
  });

  it('asks a user with Update to fill in the tax code the partner lacks, and sends it alone with the time the partner was read (QT-22 c)', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([
      {
        ...existingSuggestion,
        partner: { ...existingSuggestion.partner, taxCode: null },
        signals: [EPartnerDuplicateSignal.SimilarName],
      },
    ]);
    const aliases = answerAliases({ partner: partnerWithoutTaxCode });
    const supplements = answerSupplement();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    // The name is kept first; the dialog closes under the question (Figma 4.2, bước 3 · 5e).
    const question = await screen.findByRole('dialog', { name: SUPPLEMENT_TITLE });
    expect(dialog).not.toBeInTheDocument();
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
    expect(question).toHaveAccessibleDescription(
      'DT00125 Minh An Materials Co., Ltd has no tax code. Press Fill in to add tax code ' +
        '0101234567 to this partner; the name "An Phat Paper Co., Ltd" is kept as another name ' +
        'for it.',
    );
    expect(
      within(question)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Skip', 'Fill in']);
    expect(router.state.location.pathname).toBe('/');

    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    // Nothing but the field asked, and the version read: Update is all the server asks for.
    expect(supplements).toStrictEqual([{ taxCode: '0101234567', expectedUpdatedAt: READ_AT }]);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    {
      answer: '"Skip"',
      give: async (question: HTMLElement) =>
        userEvent.click(within(question).getByRole('button', { name: 'Skip' })),
    },
    // The question has no "Hủy" to go back to: the name is kept already.
    { answer: 'Escape', give: async () => userEvent.keyboard('{Escape}') },
  ])('opens the partner on $answer, and sends no PATCH', async ({ give }) => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    const aliases = answerAliases({ partner: partnerWithoutTaxCode });
    const supplements = answerSupplement();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const question = await saveIntoSupplementQuestion();
    await give(question);

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(supplements).toEqual([]);
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: 'An Phat Paper Co., Ltd' } }]);
  });

  it('asks nothing when the partner has the tax code and the address already', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    answerAliases({ partner: { ...partnerWithoutTaxCode, taxCode: '0109876543' } });
    const supplements = answerSupplement();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await userEvent.type(screen.getByLabelText('Address'), TYPED_ADDRESS);
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(screen.queryByRole('dialog', { name: SUPPLEMENT_TITLE })).not.toBeInTheDocument();
    expect(supplements).toEqual([]);
  });

  it('fills in the address alone and leaves out a tax code the kind of the partner refuses', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    // A person: a branch's tax code is not one of theirs (QT-04 c), the backend would refuse it.
    answerAliases({
      partner: { ...partnerWithoutTaxCode, kind: EPartnerKind.Individual, address: null },
    });
    const supplements = answerSupplement();
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await fillSupplier({ taxCode: '0101234567-001' });
    await userEvent.type(screen.getByLabelText('Address'), TYPED_ADDRESS);
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const question = await screen.findByRole('dialog', { name: SUPPLEMENT_TITLE });
    expect(question).toHaveAccessibleDescription(
      `DT00125 Minh An Materials Co., Ltd has no address. Press Fill in to add the address ` +
        `"${TYPED_ADDRESS}" to this partner; the name "An Phat Paper Co., Ltd" is kept as ` +
        'another name for it.',
    );
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(supplements).toStrictEqual([{ address: TYPED_ADDRESS, expectedUpdatedAt: READ_AT }]);
  });

  it("words the question without the name when it is the partner's own (QT-22 b, c)", async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([sameNameSuggestion]);
    answerAliases({
      isKnownName: true,
      partner: {
        code: sameNameSuggestion.partner.code,
        name: sameNameSuggestion.partner.name,
        taxCode: null,
        address: null,
        updatedAt: READ_AT,
      },
    });
    const supplements = answerSupplement();
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await userEvent.type(screen.getByLabelText('Address'), TYPED_ADDRESS);
    await save();
    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));

    const question = await screen.findByRole('dialog', { name: SUPPLEMENT_TITLE });
    expect(question).toHaveAccessibleDescription(
      'DT00126 AN PHAT PAPER CO., LTD has no tax code or address. Press Fill in to add tax code ' +
        `0101234567 and the address "${TYPED_ADDRESS}" to this partner.`,
    );
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    await waitFor(() => expect(supplements).toHaveLength(1));
    expect(supplements[0]).toStrictEqual({
      taxCode: '0101234567',
      address: TYPED_ADDRESS,
      expectedUpdatedAt: READ_AT,
    });
  });

  it.each([
    {
      since: 'someone else changed the partner since (RECORD_CHANGED)',
      failure: refusePartner(EApiErrorCode.RecordChanged, 409, [
        EAuditObjectType.Partner,
        'DT00125',
        '',
        'Trần Thị Bình',
        ECompanyRole.Accountant,
        '2027-01-12T03:05:00.000Z',
      ]),
      text:
        'Partner DT00125 was changed by Trần Thị Bình, Accountant, at 10:05 12/01/2027. ' +
        'Reload the page to see the latest version',
    },
    {
      since: 'the partner was merged since (PARTNER_MERGED)',
      failure: refusePartner(EApiErrorCode.PartnerMerged, 409, ['DT00125', 'DT00020']),
      text: 'Partner DT00125 is Merged, so it cannot be edited. Do this on the partner kept, DT00020',
    },
  ])('says $since: "Fill in" stays off, "Skip" opens the partner, read anew', async (since) => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    answerAliases({ partner: partnerWithoutTaxCode });
    const supplements = answerSupplement({ failure: since.failure });
    const { router, queryClient } = renderWithProviders(<CreatePartnerForm />);

    const question = await saveIntoSupplementQuestion();
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    const alert = await within(question).findByRole('alert');
    expect(alert).toHaveTextContent('The details were not filled in');
    expect(alert).toHaveTextContent(since.text);
    // The same version would be refused again.
    expect(within(question).getByRole('button', { name: 'Fill in' })).toBeDisabled();
    expect(router.state.location.pathname).toBe('/');

    // The partner's page reads it anew, not the version the answer to the name left in the cache.
    await userEvent.click(within(question).getByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(queryClient.getQueryState(partnerKeys.detail('pt-125'))?.isInvalidated).toBe(true);
    expect(supplements).toHaveLength(1);
  });

  it.each([
    {
      refused: 'a refused Update cell (403)',
      failure: refusePartner(EApiErrorCode.PermissionDenied, 403),
      text: 'You do not have permission to do this. Contact your administrator',
    },
    {
      // "Fill in" stays on: sent again with the same version, it cannot fill in twice (409).
      refused: 'a request that ran out of time (504)',
      failure: () => HttpResponse.json({}, { status: 504 }),
      text: 'Your action may have gone through: check before you try again.',
    },
  ])('shows $refused in the question, which stays open', async ({ failure, text }) => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    answerAliases({ partner: partnerWithoutTaxCode });
    answerSupplement({ failure });
    const { router, queryClient } = renderWithProviders(<CreatePartnerForm />);

    const question = await saveIntoSupplementQuestion();
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    const alert = await within(question).findByRole('alert');
    expect(alert).toHaveTextContent('The details were not filled in');
    expect(alert).toHaveTextContent(text);
    expect(within(question).getByRole('button', { name: 'Fill in' })).toBeEnabled();
    expect(within(question).getByRole('button', { name: 'Skip' })).toBeEnabled();
    expect(router.state.location.pathname).toBe('/');
    // Merged, filled in after all, or not: the partner's page that "Skip" opens reads it again.
    expect(queryClient.getQueryState(partnerKeys.detail('pt-125'))?.isInvalidated).toBe(true);
  });

  it('holds both buttons and Escape while "Fill in" is sent', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    answerAliases({ partner: partnerWithoutTaxCode });
    const answer = Promise.withResolvers<undefined>();
    const supplements = answerSupplement({ hold: answer.promise });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const question = await saveIntoSupplementQuestion();
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    expect(await within(question).findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(within(question).getByRole('button', { name: 'Skip' })).toBeDisabled();
    // Held back before the browser makes it a request to close the dialog.
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog')).toBe(question);
    expect(router.state.location.pathname).toBe('/');

    answer.resolve(undefined);
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-125'));
    expect(supplements).toHaveLength(1);
  });

  it('tells that it is filled in once the page was left meanwhile, and leads nowhere', async () => {
    signInWith(fin03Cells(EPermissionAction.Create, EPermissionAction.Update));
    answerPartners([existingSuggestion]);
    answerAliases({ partner: partnerWithoutTaxCode });
    const answer = Promise.withResolvers<undefined>();
    const supplements = answerSupplement({ hold: answer.promise });
    const { router } = renderWithProviders(
      <Routes>
        <Route element={<CreatePartnerForm />} path="new" />
        <Route element={<p>elsewhere</p>} path="*" />
      </Routes>,
      { route: '/new' },
    );
    const question = await saveIntoSupplementQuestion();
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));
    await waitFor(() => expect(supplements).toHaveLength(1));

    await act(async () => router.navigate('/elsewhere'));
    answer.resolve(undefined);

    expect(await screen.findByText('Tax code filled in for DT00125')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/elsewhere');
  });

  it('keeps the name and says so once "Use again" was pressed, though the page was left (QT-22 g)', async () => {
    signInWith(
      fin03Cells(EPermissionAction.Create, EPermissionAction.Delete, EPermissionAction.Update),
    );
    answerPartners([inactiveDuplicateSuggestionFixture]);
    const answer = Promise.withResolvers<undefined>();
    const updates = answerPartnerUpdates({ hold: answer.promise, partner: reactivatedPartner });
    const aliases = answerAliases({ partner: { ...reactivatedPartner, taxCode: null } });
    const { router } = renderWithProviders(
      <Routes>
        <Route element={<CreatePartnerForm />} path="new" />
        <Route element={<p>elsewhere</p>} path="*" />
      </Routes>,
      { route: '/new' },
    );
    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    const prompt = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Use again' }));
    await waitFor(() => expect(updates).toEqual([{ status: 'ACTIVE' }]));

    await act(async () => router.navigate('/elsewhere'));
    expect(aliases).toEqual([]);
    answer.resolve(undefined);

    expect(
      await screen.findByText(
        'Used DT00140. The name An Phat Paper Co., Ltd is kept as another name',
      ),
    ).toBeInTheDocument();
    expect(aliases).toEqual([{ id: 'pt-140', body: { name: 'An Phat Paper Co., Ltd' } }]);
    // The tax code it lacks is not asked about: the form it was typed on is gone.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/elsewhere');
  });

  it('uses a partner not in use again, keeps the name, then asks to fill in (QT-22 g, then c)', async () => {
    signInWith(
      fin03Cells(EPermissionAction.Create, EPermissionAction.Delete, EPermissionAction.Update),
    );
    answerPartners([
      { ...inactiveDuplicateSuggestionFixture, partner: { ...inactivePartner, taxCode: null } },
    ]);
    // In use again, saved at READ_AT: the version the answer to the name gives too.
    const sent = answerReactivation({
      partner: { ...reactivatedPartner, taxCode: null, updatedAt: READ_AT },
    });
    const { router } = renderWithProviders(<CreatePartnerForm />);

    const dialog = await saveIntoDialog();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Use this partner' }));
    const prompt = await screen.findByRole('dialog', { name: REACTIVATE_PROMPT });
    await userEvent.click(within(prompt).getByRole('button', { name: 'Use again' }));

    const question = await screen.findByRole('dialog', { name: SUPPLEMENT_TITLE });
    expect(prompt).not.toBeInTheDocument();
    expect(screen.getAllByRole('dialog')).toEqual([question]);
    await userEvent.click(within(question).getByRole('button', { name: 'Fill in' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-140'));
    // Two changes apart: one body with both would need the Delete and the Update cells.
    expect(sent).toEqual([
      { method: 'PATCH', id: 'pt-140', body: { status: 'ACTIVE' } },
      { method: 'POST', id: 'pt-140', body: { name: 'An Phat Paper Co., Ltd' } },
      {
        method: 'PATCH',
        id: 'pt-140',
        body: { taxCode: '0101234567', expectedUpdatedAt: READ_AT },
      },
    ]);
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

  it('gives the code to look an unexpected failure up by (MSG-CHUNG-33)', async () => {
    answerPartners();
    server.use(
      http.post('*/partners', () =>
        HttpResponse.json({ code: EApiErrorCode.Internal, requestId: 'req-4f2a' }, { status: 500 }),
      ),
    );
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(await screen.findByText(/reference code req-4f2a/)).toBeInTheDocument();
  });

  it('holds "Cancel" while it saves, since the request cannot be called back', async () => {
    const answer = Promise.withResolvers<undefined>();
    answerPartners();
    server.use(
      http.post('*/partners', async () => {
        await answer.promise;
        return HttpResponse.json({}, { status: 503 });
      }),
    );
    renderWithProviders(<CreatePartnerForm />);

    await fillSupplier();
    await save();

    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    answer.resolve(undefined);
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  it('leads back to the list on "Cancel" at once while nothing was typed', async () => {
    const { router } = renderWithProviders(<CreatePartnerForm />);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before it drops what was typed (MSG-CHUNG-37)', async () => {
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);
    await fillSupplier();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    const question = await screen.findByRole('dialog', { name: LEAVE_QUESTION });
    await userEvent.click(within(question).getByRole('button', { name: 'Stay' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Partner name')).toHaveValue('An Phat Paper Co., Ltd');
    expect(router.state.location.pathname).toBe('/');

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: LEAVE_QUESTION })).getByRole('button', {
        name: 'Leave anyway',
      }),
    );
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners'));
    expect(requests).toEqual({ searches: [], bodies: [] });
  });
});
