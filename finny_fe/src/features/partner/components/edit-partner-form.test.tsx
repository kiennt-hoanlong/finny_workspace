import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  EPartnerKind,
  EPartnerRole,
  EPartnerRoleHold,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  fin03Cells,
  individualPartnerFixture,
  individualRevealedNumbersFixture,
  internalCompanyFixture,
  partnerFixture,
  refuseLate,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';
import { findToast } from '@/test-utils/toast';

import { partnerKeys } from '../queries';
import { EditPartnerForm } from './edit-partner-form';

import type { IPartner } from '@finny/shared';

/** A company of the group that has stopped since: `GET /internal-companies` no longer lists it. */
const stoppedCompany = { id: 'co-old', code: 'OLD', name: 'Old Trading Co., Ltd' };

/** How a refusal names the partner of the form. */
const NAMED = [EAuditObjectType.Partner, partnerFixture.code, ''];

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

/**
 * Answers `PATCH /partners/:id` with the refusal `code` of the backend, and keeps the bodies.
 * `mentions`: what the sentence of the refusal names.
 */
const refuseUpdates = (code: EApiErrorCode, status = 400, mentions: string[] = []) => {
  const bodies: unknown[] = [];
  server.use(
    http.patch('*/partners/:id', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ code, mentions }, { status });
    }),
  );
  return bodies;
};

/** Answers "Hiện" with the numbers of the person in full, and keeps each request for them. */
const countReveals = () => {
  const reveals: unknown[] = [];
  server.use(
    http.post('*/partners/:id/reveal', ({ params }) => {
      reveals.push(params.id);
      return HttpResponse.json(individualRevealedNumbersFixture);
    }),
  );
  return reveals;
};

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

/** Every message on the screen: under a box, or in the callout of a failed save. */
const listMessages = () => screen.queryAllByRole('alert').map(({ textContent }) => textContent);

const MASKED_NUMBER = 'This number still has * signs. Type the whole number';
const TAX_CODE_FORMAT =
  'The tax code is not in a valid form. Type 10 digits or the form 0123456789-001 for an ' +
  'organization, 10 or 12 digits for an individual';

beforeAll(stubModalDialogs);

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
      note: 'Transfers only',
    };
    renderWithProviders(<EditPartnerForm partner={partner} />);

    const code = screen.getByLabelText('Partner code');
    expect(code).toHaveValue('NCC0001');
    expect(code).toBeDisabled();
    expect(code).toHaveAccessibleDescription(
      'To change the code, use "Change code" on the partner page',
    );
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
    expect(screen.getByRole('combobox', { name: 'Partner groups' })).toHaveTextContent(
      'VPP Office supplies',
    );
    expect(screen.getByLabelText('Note')).toHaveValue('Transfers only');
    expect(screen.getByLabelText('The partner is abroad')).not.toBeChecked();
    expect(screen.getByLabelText('The partner is another company of the group')).not.toBeChecked();
    expect(screen.queryByLabelText('ID number')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Matching company' })).not.toBeInTheDocument();
  });

  it('saves the fields of the form, never the code, says so and goes back to the partner', async () => {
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
    expect(screen.getByText('Partner NCC0001 saved')).toBeInTheDocument();
    expect(updates).toEqual([
      {
        id: 'pt-1',
        body: {
          name: 'An Phat Paper JSC',
          kind: EPartnerKind.Organization,
          isCustomer: false,
          isSupplier: true,
          isForeign: false,
          taxCode: '0101234567',
          identityNo: null,
          internalCompanyId: null,
          address: null,
          phone: '0243 123 4567',
          email: null,
          shortName: null,
          contactName: 'Ms Lan',
          receivableCreditDays: null,
          payableCreditDays: 30,
          groupIds: partnerFixture.groups.map(({ id }) => id),
          note: null,
          expectedUpdatedAt: '2026-01-01T00:00:00.000Z',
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

    const taxCode = screen.getByLabelText('Tax code');
    const email = screen.getByLabelText('Email');
    expect(taxCode).toBeRequired();
    expect(taxCode).toHaveAccessibleDescription('Required for an organization in Vietnam');
    await userEvent.clear(taxCode);
    await userEvent.type(email, 'not-an-email');
    await save();

    // One thing per "Lưu" (BA-Q-085): the box left empty first (5a), then the email (5d).
    await waitFor(() => expect(listMessages()).toEqual(['The tax code is missing. Enter it']));
    expect(taxCode).toBeInvalid();
    expect(taxCode).toHaveFocus();
    expect(email).toHaveAttribute('aria-invalid', 'false');

    await userEvent.type(taxCode, '0101234567');
    await save();

    await waitFor(() =>
      expect(listMessages()).toEqual([
        'The email is not in the right format. Enter it like ketoan@congty.vn',
      ]),
    );
    expect(email).toBeInvalid();
    expect(email).toHaveFocus();
    expect(updates).toEqual([]);
    expect(router.state.location.pathname).toBe('/');
  });

  it('asks no tax code of an organization that came without one (UC 4.2 Kiểm thêm 8, QT-04 a)', async () => {
    const updates = answerUpdates();
    renderWithProviders(<EditPartnerForm partner={{ ...partnerFixture, taxCode: null }} />);

    const taxCode = screen.getByLabelText('Tax code');
    expect(taxCode).not.toBeRequired();
    expect(taxCode).not.toHaveAccessibleDescription();
    await userEvent.type(screen.getByLabelText('Address'), '32 Cat Linh, Ha Noi');
    await save();

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({ body: { taxCode: null, address: '32 Cat Linh, Ha Noi' } });
  });

  it('drops what the save before was refused for once "Lưu" finds a box wrong', async () => {
    refuseUpdates(EApiErrorCode.PermissionDenied, 403);
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
    await save();
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Partner name'));
    await save();

    await waitFor(() => expect(listMessages()).toEqual(['The partner name is missing. Enter it']));
  });

  it('gives the focus back to "Lưu" once the save was refused', async () => {
    server.use(http.patch('*/partners/:id', refuseLate));
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus());
  });

  it('opens a person with the numbers masked as they came, and asks for nothing in full', () => {
    const reveals = countReveals();
    renderWithProviders(<EditPartnerForm partner={individualPartnerFixture} />);

    expect(screen.getByLabelText('Tax code')).toHaveValue('******5678');
    expect(screen.getByLabelText('ID number')).toHaveValue('********2345');
    expect(reveals).toEqual([]);
  });

  it('leaves out of the save the numbers of a person left masked (QT-34, 2.1)', async () => {
    const updates = answerUpdates();
    const reveals = countReveals();
    renderWithProviders(<EditPartnerForm partner={individualPartnerFixture} />);

    await userEvent.type(screen.getByLabelText('Phone'), '0912 345 678');
    await save();

    await waitFor(() => expect(updates).toHaveLength(1));
    const [{ body }] = updates as [{ body: Record<string, unknown> }];
    expect(body).toMatchObject({ kind: EPartnerKind.Individual, phone: '0912 345 678' });
    expect(body).not.toHaveProperty('taxCode');
    expect(body).not.toHaveProperty('identityNo');
    expect(reveals).toEqual([]);
  });

  it('refuses a number typed over its mask that still holds a *', async () => {
    const updates = answerUpdates();
    renderWithProviders(<EditPartnerForm partner={individualPartnerFixture} />);

    const taxCode = screen.getByLabelText('Tax code');
    await userEvent.type(taxCode, '{Backspace}9');
    await userEvent.type(screen.getByLabelText('ID number'), '{Backspace}');
    await save();

    expect(await screen.findAllByText(MASKED_NUMBER)).toHaveLength(1);
    expect(taxCode).toBeInvalid();
    expect(taxCode).toHaveFocus();
    expect(screen.getByLabelText('ID number')).toBeInvalid();
    expect(updates).toEqual([]);
  });

  it('sends a number typed in full over its mask, and null for one cleared', async () => {
    const updates = answerUpdates();
    renderWithProviders(<EditPartnerForm partner={individualPartnerFixture} />);

    const taxCode = screen.getByLabelText('Tax code');
    await userEvent.clear(taxCode);
    await userEvent.type(taxCode, '8012345679');
    await userEvent.clear(screen.getByLabelText('ID number'));
    await save();

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({ body: { taxCode: '8012345679', identityNo: null } });
  });

  it('leaves a masked tax code to the backend when a person becomes an organization (2.1)', async () => {
    const updates = refuseUpdates(EApiErrorCode.PartnerTaxCodeInvalid);
    const { router } = renderWithProviders(<EditPartnerForm partner={individualPartnerFixture} />);

    await userEvent.click(screen.getByRole('combobox', { name: 'Partner type' }));
    await userEvent.click(screen.getByRole('option', { name: 'Organization' }));
    await save();

    // The backend checks the full number it holds against the new kind, and refuses it (5d).
    expect(await screen.findByText(TAX_CODE_FORMAT)).toBeInTheDocument();
    const taxCode = screen.getByLabelText('Tax code');
    expect(taxCode).toBeInvalid();
    expect(taxCode).toHaveFocus();
    expect(updates).toHaveLength(1);
    expect(updates[0]).toMatchObject({ kind: EPartnerKind.Organization, identityNo: null });
    expect(updates[0]).not.toHaveProperty('taxCode');
    expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('leaves out the masked tax code of a person abroad too, any text there being a tax code', async () => {
    const updates = answerUpdates();
    renderWithProviders(
      <EditPartnerForm partner={{ ...individualPartnerFixture, isForeign: true }} />,
    );
    expect(screen.getByLabelText('The partner is abroad')).toBeChecked();

    await save();

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({ body: { isForeign: true } });
    expect(updates[0]).not.toHaveProperty('body.taxCode');
  });

  describe('"Hiện" beside the saved numbers of a person (QT-34 c)', () => {
    const getTaxCode = () => screen.getByLabelText('Tax code', { selector: 'input' });
    const getIdentityNo = () => screen.getByLabelText('ID number', { selector: 'input' });
    const getButtons = (name: RegExp) =>
      screen.queryAllByRole('button', { name }).map((button) => button.getAttribute('aria-label'));

    beforeEach(() => signInWith(fin03Cells(EPermissionAction.Update)));

    it('shows them all at one press, which counts once, and changes nothing', async () => {
      const reveals = countReveals();
      const updates = answerUpdates();
      const { router } = renderWithProviders(
        <EditPartnerForm partner={individualPartnerFixture} />,
      );

      await userEvent.click(await screen.findByRole('button', { name: 'Show ID number' }));
      await waitFor(() => expect(getIdentityNo()).toHaveValue('001090012345'));
      expect(getTaxCode()).toHaveValue('8012345678');
      expect(reveals).toEqual([individualPartnerFixture.id]);

      await userEvent.click(screen.getByRole('button', { name: 'Hide Tax code' }));
      expect(getTaxCode()).toHaveValue('******5678');
      expect(getIdentityNo()).toHaveValue('********2345');

      await userEvent.click(screen.getByRole('button', { name: 'Show Tax code' }));
      await waitFor(() => expect(getTaxCode()).toHaveValue('8012345678'));
      // Going through the box leaves it as saved.
      await userEvent.click(getTaxCode());
      await userEvent.tab();
      await save();
      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0]).not.toHaveProperty('body.taxCode');
      expect(updates[0]).not.toHaveProperty('body.identityNo');
      expect(router.state.location.pathname).toBe('/catalogs/partners/pt-130');
    });

    it('takes a correction of the number in full, the other one staying as saved', async () => {
      const updates = answerUpdates();
      countReveals();
      renderWithProviders(<EditPartnerForm partner={individualPartnerFixture} />);
      await userEvent.click(await screen.findByRole('button', { name: 'Show Tax code' }));
      await waitFor(() => expect(getTaxCode()).toHaveValue('8012345678'));

      await userEvent.type(getTaxCode(), '{Backspace}9');
      expect(getTaxCode()).toHaveValue('8012345679');
      // What was typed reads in full as long as the form is open: nothing to show or to mask there.
      expect(getButtons(/Tax code/)).toEqual([]);
      await userEvent.click(screen.getByRole('button', { name: 'Hide ID number' }));
      expect(getTaxCode()).toHaveValue('8012345679');
      expect(getIdentityNo()).toHaveValue('********2345');
      await save();

      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0]).toMatchObject({ body: { taxCode: '8012345679' } });
      expect(updates[0]).not.toHaveProperty('body.identityNo');
    });

    it('takes the number in full typed back for the saved one: "Hủy" asks nothing', async () => {
      countReveals();
      const { router } = renderWithProviders(
        <EditPartnerForm partner={individualPartnerFixture} />,
      );
      await userEvent.click(await screen.findByRole('button', { name: 'Show Tax code' }));
      await waitFor(() => expect(getTaxCode()).toHaveValue('8012345678'));

      await userEvent.type(getTaxCode(), '{Backspace}');
      expect(getButtons(/Tax code/)).toEqual([]);
      await userEvent.type(getTaxCode(), '8');
      expect(getTaxCode()).toHaveValue('8012345678');
      expect(getButtons(/Tax code/)).toEqual(['Hide Tax code']);
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-130'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('says why the numbers could not be shown, and leaves them masked', async () => {
      server.use(http.post('*/partners/:id/reveal', () => HttpResponse.error()));
      renderWithProviders(
        <main>
          <EditPartnerForm partner={individualPartnerFixture} />
        </main>,
        { locale: 'vi' },
      );

      await userEvent.click(await screen.findByRole('button', { name: 'Hiện Mã số thuế' }));

      expect(
        await findToast('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Mã số thuế', { selector: 'input' })).toHaveValue('******5678');
    });

    it('stands only by a number the person has', async () => {
      renderWithProviders(
        <EditPartnerForm partner={{ ...individualPartnerFixture, taxCode: null }} />,
      );

      await screen.findByRole('button', { name: 'Show ID number' });
      expect(getButtons(/^Show/)).toEqual(['Show ID number']);
    });

    it('is not there for an organization, whose tax code is never masked', async () => {
      const { queryClient } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      expect(getTaxCode()).toHaveValue('0101234567');
      expect(getButtons(/^Show/)).toEqual([]);
    });
  });

  it('keeps the company a partner stands for, even one that has stopped (P0-T08)', async () => {
    const updates = answerUpdates();
    renderWithProviders(
      <EditPartnerForm partner={{ ...partnerFixture, internalCompany: stoppedCompany }} />,
    );

    expect(screen.getByLabelText('The partner is another company of the group')).toBeChecked();
    const picker = screen.getByRole('combobox', { name: 'Matching company' });
    expect(picker).toHaveTextContent('Old Trading Co., Ltd');
    await userEvent.click(picker);
    const list = await screen.findByRole('listbox');
    expect(
      await within(list).findByRole('option', { name: 'Mindra Co., Ltd' }),
    ).toBeInTheDocument();
    expect(within(list).getByRole('option', { name: 'Old Trading Co., Ltd' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await save();

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({ body: { internalCompanyId: 'co-old' } });
  });

  it('clears the company once "Công ty trong nhóm" is unticked', async () => {
    const updates = answerUpdates();
    renderWithProviders(
      <EditPartnerForm partner={{ ...partnerFixture, internalCompany: internalCompanyFixture }} />,
    );

    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));
    await save();

    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).toMatchObject({ body: { internalCompanyId: null } });
    expect(updates[0]).not.toHaveProperty('body.isInternal');
  });

  it('shows at the picker that the company picked is no longer active', async () => {
    refuseUpdates(EApiErrorCode.PartnerCompanyUnavailable);
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await userEvent.click(screen.getByLabelText('The partner is another company of the group'));
    await userEvent.click(screen.getByRole('combobox', { name: 'Matching company' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Mindra Co., Ltd' }));
    await save();

    expect(
      await screen.findByText('This company is no longer active. Pick another company'),
    ).toBeInTheDocument();
    const picker = screen.getByRole('combobox', { name: 'Matching company' });
    expect(picker).toBeInvalid();
    expect(picker).toHaveFocus();
    expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();
  });

  it('shows the refusal of a user who may not edit partners (403)', async () => {
    refuseUpdates(EApiErrorCode.PermissionDenied, 403);
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(
      screen.getByText('You do not have permission to do this. Contact your administrator'),
    ).toBeInTheDocument();
  });

  it('names the partners a changed one now looks like, and that a suggestion was made (QT-23)', async () => {
    server.use(
      http.patch('*/partners/:id', () =>
        HttpResponse.json({
          ...partnerFixture,
          createdMergeSuggestions: [
            { id: 'ms-7', other: { id: 'pt-7', code: 'NCC-07', name: 'Cty An Phát' } },
          ],
        }),
      ),
    );
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />, { locale: 'vi' });

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(
      await screen.findByText(
        'Đã lưu. Đối tác này có dấu hiệu trùng với NCC-07, đã tạo đề xuất gộp để kế toán xem lại',
      ),
    ).toBeInTheDocument();
  });

  it('sends the user to the partner kept when theirs was merged meanwhile (MSG-CHUNG-05)', async () => {
    refuseUpdates(EApiErrorCode.PartnerMerged, 409, ['NCC0001', 'DT00125']);
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />, {
      locale: 'vi',
    });

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đối tác NCC0001 đang ở trạng thái Đã gộp nên không sửa được. Hãy làm việc này ở đối tác giữ lại DT00125',
    );
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  describe('"Lý do" of a partner in the books (UC 4.2 S3a, S3b; QT-26 a, b)', () => {
    /** Answers whether an entry in the books names the partner. */
    const answerUsage = (hasPostedEntry: boolean) => {
      server.use(http.get('*/partners/:id/usage', () => HttpResponse.json({ hasPostedEntry })));
    };
    const queryReason = () => screen.queryByLabelText('Reason');
    const toggleAbroad = async () =>
      userEvent.click(screen.getByLabelText('The partner is abroad'));

    it('asks why the tax code changes, then saves the reason with it (kiểm thêm 7)', async () => {
      answerUsage(true);
      const updates = answerUpdates();
      const { router } = renderWithProviders(
        <EditPartnerForm partner={{ ...partnerFixture, taxCode: '0102468136' }} />,
        { locale: 'vi' },
      );
      const press = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

      await userEvent.type(screen.getByLabelText('Mã số thuế'), '{Backspace}5');
      const reason = await screen.findByLabelText('Lý do');
      expect(reason).toBeRequired();
      await press();

      await waitFor(() => expect(listMessages()).toEqual(['Chưa nhập Lý do. Hãy nhập Lý do']));
      expect(reason).toBeInvalid();
      await waitFor(() => expect(reason).toHaveFocus());
      expect(updates).toEqual([]);

      await userEvent.type(reason, 'Sửa mã số thuế nhập sai');
      await press();

      await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
      expect(updates).toHaveLength(1);
      expect(updates[0]).toMatchObject({
        body: { taxCode: '0102468135', reason: 'Sửa mã số thuế nhập sai' },
      });
    });

    it('asks why the name changes too, and has the aliases read again (S3b, QT-26 c)', async () => {
      answerUsage(true);
      const updates = answerUpdates();
      const { queryClient, router } = renderWithProviders(
        <EditPartnerForm partner={partnerFixture} />,
        { locale: 'vi' },
      );
      queryClient.setQueryData(partnerKeys.aliases('pt-1'), []);
      const press = async () => userEvent.click(screen.getByRole('button', { name: 'Lưu' }));
      const name = screen.getByLabelText('Tên đối tác');

      await userEvent.type(name, ' Moi');
      expect(await screen.findByLabelText('Lý do')).toBeRequired();
      await userEvent.type(name, '{Backspace}{Backspace}{Backspace}{Backspace}');
      expect(screen.queryByLabelText('Lý do')).not.toBeInTheDocument();

      await userEvent.type(name, ' Moi');
      await press();
      await waitFor(() => expect(listMessages()).toEqual(['Chưa nhập Lý do. Hãy nhập Lý do']));
      expect(updates).toEqual([]);

      const reason = 'Đổi tên theo giấy chứng nhận đăng ký doanh nghiệp mới';
      await userEvent.type(screen.getByLabelText('Lý do'), reason);
      await press();

      await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
      expect(updates).toHaveLength(1);
      expect(updates[0]).toMatchObject({ body: { name: `${partnerFixture.name} Moi`, reason } });
      expect(queryClient.getQueryState(partnerKeys.aliases('pt-1'))?.isInvalidated).toBe(true);
    });

    it('stands as long as the type or "Nước ngoài" is changed, and keeps what was typed', async () => {
      answerUsage(true);
      const updates = answerUpdates();
      renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
      const pickType = async (name: string) => {
        await userEvent.click(screen.getByRole('combobox', { name: 'Partner type' }));
        await userEvent.click(screen.getByRole('option', { name }));
      };
      expect(queryReason()).not.toBeInTheDocument();

      await toggleAbroad();
      await userEvent.type(await screen.findByLabelText('Reason'), 'Typed by mistake');
      await toggleAbroad();
      expect(queryReason()).not.toBeInTheDocument();
      await pickType('Individual');
      expect(queryReason()).toHaveValue('Typed by mistake');
      await pickType('Organization');
      expect(queryReason()).not.toBeInTheDocument();
      await save();

      // Nothing the books hold changed: the reason stays behind.
      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0]).not.toHaveProperty('body.reason');
    });

    it('is nothing to lose once the change it was for is taken back: "Cancel" asks nothing', async () => {
      answerUsage(true);
      const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
      await toggleAbroad();
      await userEvent.type(await screen.findByLabelText('Reason'), 'Typed by mistake');
      await toggleAbroad();

      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

      await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('is not asked for of a partner no entry in the books names', async () => {
      const updates = answerUpdates();
      const { queryClient } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      await toggleAbroad();
      expect(queryReason()).not.toBeInTheDocument();
      await save();

      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0]).toMatchObject({ body: { isForeign: true } });
      expect(updates[0]).not.toHaveProperty('body.reason');
    });

    it.each<[string, IPartner, () => Promise<void>]>([
      [
        'a tax code still missing',
        { ...partnerFixture, taxCode: null },
        async () => userEvent.type(screen.getByLabelText('Tax code'), '0101234567'),
      ],
      [
        'another change of a person whose numbers stay masked',
        individualPartnerFixture,
        async () => userEvent.type(screen.getByLabelText('Phone'), '0912 345 678'),
      ],
    ])('is not asked for %s', async (_change, partner, change) => {
      answerUsage(true);
      const updates = answerUpdates();
      const { queryClient } = renderWithProviders(<EditPartnerForm partner={partner} />);
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));

      await change();
      expect(queryReason()).not.toBeInTheDocument();
      await save();

      await waitFor(() => expect(updates).toHaveLength(1));
      expect(updates[0]).not.toHaveProperty('body.reason');
    });

    it('comes with the refusal of the backend when the form could not know', async () => {
      const bodies: unknown[] = [];
      server.use(
        http.get('*/partners/:id/usage', () => HttpResponse.error()),
        http.patch('*/partners/:id', async ({ request }) => {
          const body = (await request.json()) as object;
          bodies.push(body);
          return 'reason' in body
            ? HttpResponse.json(partnerFixture)
            : HttpResponse.json(
                {
                  code: EApiErrorCode.FieldsRejected,
                  fieldErrors: [
                    { field: 'reason', code: EApiErrorCode.FieldRequired, mentions: [] },
                  ],
                },
                { status: 400 },
              );
        }),
      );
      const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
      await toggleAbroad();
      expect(queryReason()).not.toBeInTheDocument();

      await save();

      const reason = await screen.findByLabelText('Reason');
      await waitFor(() => expect(reason).toHaveFocus());
      // Said at the box, not as a save that failed.
      expect(listMessages()).toEqual(['Reason is missing. Enter Reason']);
      expect(screen.queryByText('The partner was not saved')).not.toBeInTheDocument();

      await userEvent.type(reason, 'Moved abroad');
      await save();

      await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
      expect(bodies).toHaveLength(2);
      expect(bodies[1]).toMatchObject({ isForeign: true, reason: 'Moved abroad' });
    });

    it('cuts what is pasted past 1.000 characters, and says so (MSG-CHUNG-20)', async () => {
      answerUsage(true);
      renderWithProviders(<EditPartnerForm partner={partnerFixture} />, { locale: 'vi' });
      await userEvent.click(screen.getByLabelText('Đối tác ở nước ngoài'));
      const reason = await screen.findByLabelText('Lý do');

      await userEvent.click(reason);
      await userEvent.paste('ệ'.repeat(1001));

      expect(
        await screen.findByText('Lý do tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
      ).toBeInTheDocument();
      expect(reason).toHaveValue('ệ'.repeat(1000));
    });
  });

  it('says at which companies a role is still in use, and keeps it unticked (UC 4.2 S3c)', async () => {
    const bodies: unknown[] = [];
    server.use(
      http.patch('*/partners/:id', async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(
          {
            code: EApiErrorCode.PartnerRoleInUse,
            details: [
              {
                code: EPartnerRoleHold.Balance,
                role: EPartnerRole.Customer,
                companyName: 'Mindra',
                amount: 12_000_000,
              },
              {
                code: EPartnerRoleHold.Elsewhere,
                role: EPartnerRole.Customer,
                companyName: null,
                amount: null,
              },
            ],
          },
          { status: 409 },
        );
      }),
    );
    renderWithProviders(
      <EditPartnerForm partner={{ ...partnerFixture, isCustomer: true, isSupplier: true }} />,
      { locale: 'vi' },
    );
    const customer = screen.getByRole('checkbox', { name: 'Là khách hàng' });

    await userEvent.click(customer);
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    const refusal = await screen.findByRole('alert');
    expect(refusal).toHaveTextContent(
      'Đối tác còn số dư phải thu tại Mindra: 12.000.000 đ nên không bỏ được tư cách Khách hàng. Hãy xử lý hết trước',
    );
    expect(refusal).toHaveTextContent(
      'Đối tác còn số dư hoặc chứng từ phải thu ở pháp nhân khác trong nhóm nên không bỏ được tư cách Khách hàng. Hãy nhờ kế toán của pháp nhân đó xử lý hết trước',
    );
    expect(bodies).toEqual([expect.objectContaining({ isCustomer: false, isSupplier: true })]);
    expect(customer).not.toBeChecked();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  it('says who saved the partner since it was read (MSG-CHUNG-02) and keeps what was typed', async () => {
    const updates = refuseUpdates(EApiErrorCode.RecordChanged, 409, [
      ...NAMED,
      'Trần Thị Bình',
      ECompanyRole.Accountant,
      '2027-01-12T03:05:00.000Z',
    ]);
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />, {
      locale: 'vi',
    });

    const name = screen.getByLabelText('Tên đối tác');
    await userEvent.clear(name);
    await userEvent.type(name, 'Công ty CP Giấy An Phát');
    await userEvent.type(screen.getByLabelText('Điện thoại'), '0243 123 4567');
    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    const callout = await screen.findByRole('alert');
    expect(callout).toHaveTextContent('Chưa lưu được đối tác');
    expect(callout).toHaveTextContent(
      'Đối tác NCC0001 đã được Trần Thị Bình, Kế toán, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
    expect(updates).toEqual([
      expect.objectContaining({ expectedUpdatedAt: partnerFixture.updatedAt }),
    ]);
    expect(name).toHaveValue('Công ty CP Giấy An Phát');
    expect(screen.getByLabelText('Điện thoại')).toHaveValue('0243 123 4567');
    expect(router.state.location.pathname).toBe('/');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  it('reads the partner again after a 409 RECORD_CHANGED', async () => {
    refuseUpdates(EApiErrorCode.RecordChanged, 409);
    const { queryClient } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
    queryClient.setQueryData(partnerKeys.detail('pt-1'), partnerFixture);

    await save();

    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(queryClient.getQueryState(partnerKeys.detail('pt-1'))?.isInvalidated).toBe(true);
  });

  it('says the user saved it in another tab, not someone else (MSG-CHUNG-03)', async () => {
    refuseUpdates(EApiErrorCode.RecordChangedByYou, 409, [...NAMED, '2027-01-12T03:05:00.000Z']);
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />, { locale: 'vi' });

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn vừa đổi đối tác NCC0001 ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
    );
  });

  it('says the partner was deleted meanwhile, by whom and when (MSG-CHUNG-10)', async () => {
    refuseUpdates(EApiErrorCode.RecordRemoved, 409, [
      ...NAMED,
      'Trần Thị Bình',
      ECompanyRole.Accountant,
      '2027-01-12T03:05:00.000Z',
    ]);
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />, { locale: 'vi' });

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đối tác NCC0001 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    );
  });

  it('says nothing was saved when the connection drops, and keeps what was typed (MSG-CHUNG-34)', async () => {
    server.use(http.patch('*/partners/:id', () => HttpResponse.error()));
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />, { locale: 'vi' });
    const name = screen.getByLabelText('Tên đối tác');
    await userEvent.clear(name);
    await userEvent.type(name, 'Công ty CP Giấy An Phát');

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    );
    expect(name).toHaveValue('Công ty CP Giấy An Phát');
  });

  it('gives the code to look an unexpected failure up by (MSG-CHUNG-33)', async () => {
    server.use(
      http.patch('*/partners/:id', () =>
        HttpResponse.json({ code: EApiErrorCode.Internal, requestId: 'req-4f2a' }, { status: 500 }),
      ),
    );
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />, { locale: 'vi' });

    await userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    );
  });

  it('holds "Cancel" while it saves, since the request cannot be called back', async () => {
    const answer = Promise.withResolvers<undefined>();
    server.use(
      http.patch('*/partners/:id', async () => {
        await answer.promise;
        return HttpResponse.json({}, { status: 503 });
      }),
    );
    renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await save();

    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    answer.resolve(undefined);
    expect(await screen.findByText('The partner was not saved')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled();
  });

  it('leads back to the partner on "Cancel" at once while nothing changed', async () => {
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks before it drops a change (MSG-CHUNG-37)', async () => {
    const updates = answerUpdates();
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />, {
      locale: 'vi',
    });
    await userEvent.type(screen.getByLabelText('Điện thoại'), '0912');

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    const question = await screen.findByRole('dialog', {
      name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?',
    });
    await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));
    expect(screen.getByLabelText('Điện thoại')).toHaveValue('0912');
    expect(router.state.location.pathname).toBe('/');

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(updates).toEqual([]);
  });
});
