import { useState } from 'react';

import {
  EAccountDueDateSource,
  EApiErrorCode,
  EPartnerDuplicateSignal,
  EPartnerStatus,
  EPermissionAction,
} from '@finny/shared';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { Route, Routes } from 'react-router';

import {
  answerAliases,
  answerCodeChecks,
  answerPartners,
  answerPartnerUpdates,
  fin03Cells,
  findToast,
  partnerFixture,
  refusePartner,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
} from '@/test-utils';

import { QuickAddPartnerDialog } from './quick-add-partner-dialog';

import type { IPartner, IPartnerDuplicateSuggestion, ISavedPartner } from '@finny/shared';

import type { TPartnerLineAccount } from '../types';

const { Create, Update, Delete } = EPermissionAction;

const RECEIVABLE: TPartnerLineAccount = {
  code: '131',
  dueDateSource: EAccountDueDateSource.PaymentTermReceivable,
};
const PAYABLE: TPartnerLineAccount = {
  code: '331',
  dueDateSource: EAccountDueDateSource.PaymentTermPayable,
};

/** The name typed into the box "Đối tác". */
const TYPED_NAME = 'Cty Minh An';
const ENTRY_NOTE = 'Dữ liệu trên bút toán giữ nguyên.';
const NAME_REQUIRED = 'Chưa nhập Tên đối tác. Hãy nhập Tên đối tác';
const TAX_CODE_REQUIRED = 'Chưa nhập Mã số thuế. Hãy nhập Mã số thuế';
const TAX_CODE_FORMAT =
  'Mã số thuế không đúng định dạng. Hãy nhập 10 chữ số hoặc dạng 0123456789-001 với tổ chức, ' +
  '10 hoặc 12 chữ số với cá nhân';
const ROLE_REQUIRED = 'Chưa chọn tư cách. Hãy chọn Là khách hàng, Là nhà cung cấp hoặc cả hai';
const CODE_TAKEN = 'Mã đối tác NCC0001 đã có. Hãy nhập mã đối tác khác';
const LEAVE_QUESTION = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const SUPPLEMENT_QUESTION = 'Bổ sung thông tin còn thiếu?';
const USE_THIS = 'Dùng đối tác này';
const ADD_NEW = 'Không phải, thêm đối tác mới';

/** What the backend answers "Thêm" with: the next DT code, for the code left empty (QT-02). */
const createdPartner: ISavedPartner = {
  ...partnerFixture,
  id: 'pt-132',
  code: 'DT00132',
  name: TYPED_NAME,
  createdMergeSuggestions: [],
};

/** P0-T06-S2: the partner that looks like the one typed (QT-21). */
const existingSuggestion: IPartnerDuplicateSuggestion = {
  partner: {
    id: 'pt-125',
    code: 'DT00125',
    name: 'Công ty TNHH Vật tư Minh An',
    taxCode: null,
    address: '12 Láng Hạ, Đống Đa, Hà Nội',
    status: EPartnerStatus.Active,
    isInternal: false,
  },
  signals: [EPartnerDuplicateSignal.SimilarName],
  matchedMerged: null,
};
/** The same partner as the backend answers it: a supplier with nothing left to fill in. */
const existingPartner: Partial<IPartner> = {
  code: existingSuggestion.partner.code,
  name: existingSuggestion.partner.name,
  taxCode: '0101234567',
  address: existingSuggestion.partner.address,
  isCustomer: false,
  isSupplier: true,
};

interface IVoucherProps {
  account?: TPartnerLineAccount | null;
  typedName?: string;
  onPick: (partner: IPartner) => void;
  onClose: () => void;
}

/** A journal line that lacks its partner, with the dialog of "+ Thêm đối tác" open over it. */
const Voucher = ({ account = PAYABLE, typedName = TYPED_NAME, onPick, onClose }: IVoucherProps) => {
  const [isAdding, setIsAdding] = useState(true);
  return (
    <main>
      {isAdding ? (
        <QuickAddPartnerDialog
          account={account}
          onPick={onPick}
          typedName={typedName}
          onClose={() => {
            onClose();
            setIsAdding(false);
          }}
        />
      ) : null}
    </main>
  );
};

/** Opens the dialog, for a user who holds the Create cell and `actions`. */
const openDialog = async (
  voucher: Omit<IVoucherProps, 'onPick' | 'onClose'> = {},
  ...actions: EPermissionAction[]
) => {
  signInWith(fin03Cells(Create, ...actions));
  const onPick = vi.fn<(partner: IPartner) => void>();
  const onClose = vi.fn<() => void>();
  const { router } = renderWithProviders(
    <Routes>
      <Route element={<Voucher {...voucher} onClose={onClose} onPick={onPick} />} path="new" />
      <Route element={<main>elsewhere</main>} path="*" />
    </Routes>,
    { locale: 'vi', route: '/new' },
  );
  const dialog = await screen.findByRole('dialog', { name: 'Thêm đối tác' });
  return { dialog, onPick, onClose, router };
};

const press = async (name: string, inside: HTMLElement) =>
  userEvent.click(within(inside).getByRole('button', { name }));

/** Types the tax code an organization in Vietnam needs, and presses "Thêm". */
const add = async (dialog: HTMLElement) => {
  await userEvent.type(within(dialog).getByLabelText('Mã số thuế'), '0101234567');
  await press('Thêm', dialog);
};

/** Every message on the screen: under a box, or in the callout of a failed save. */
const listMessages = () => screen.queryAllByRole('alert').map(({ textContent }) => textContent);

/** No dialog is left: this one asked its caller to take it away, once. */
const expectClosed = async (onClose: () => void) => {
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(onClose).toHaveBeenCalledTimes(1);
};

beforeAll(stubModalDialogs);

describe('QuickAddPartnerDialog', () => {
  it.each([
    {
      line: 'a payable account',
      account: PAYABLE,
      note: `Dòng đang chọn ghi tài khoản 331 nên tư cách chọn sẵn Nhà cung cấp. ${ENTRY_NOTE}`,
      isCustomer: false,
      isSupplier: true,
    },
    {
      line: 'a receivable account',
      account: RECEIVABLE,
      note: `Dòng đang chọn ghi tài khoản 131 nên tư cách chọn sẵn Khách hàng. ${ENTRY_NOTE}`,
      isCustomer: true,
      isSupplier: false,
    },
    {
      // Its due date is typed by hand: nothing tells what the partner is (QT-33 a).
      line: 'an account that presets no role',
      account: { code: '141', dueDateSource: EAccountDueDateSource.PaymentTermManual },
      note: ENTRY_NOTE,
      isCustomer: false,
      isSupplier: false,
    },
    {
      line: 'no account yet',
      account: null,
      note: ENTRY_NOTE,
      isCustomer: false,
      isSupplier: false,
    },
  ])(
    'opens with the name searched for and the role of $line (UC 4.4 bước 2, QT-33 a)',
    async (line) => {
      const { dialog } = await openDialog({ account: line.account, typedName: `  ${TYPED_NAME} ` });

      expect(dialog).toHaveAccessibleDescription(line.note);
      const box = within(dialog);
      expect(box.getByLabelText('Tên đối tác')).toHaveValue(TYPED_NAME);
      expect(box.getByLabelText('Mã đối tác')).toHaveValue('');
      expect(box.getByLabelText('Mã đối tác')).toHaveAttribute('placeholder', 'Để trống để tự cấp');
      expect(box.getByRole('radio', { name: 'Tổ chức' })).toBeChecked();
      expect(box.getByRole('radio', { name: 'Cá nhân' })).not.toBeChecked();
      expect(box.getByLabelText('Đối tác ở nước ngoài')).not.toBeChecked();
      expect(box.getByLabelText('Mã số thuế')).toHaveValue('');
      expect(box.getByLabelText<HTMLInputElement>('Là khách hàng').checked).toBe(line.isCustomer);
      expect(box.getByLabelText<HTMLInputElement>('Là nhà cung cấp').checked).toBe(line.isSupplier);
      // An organization has no "Số giấy tờ", and the voucher needs nothing else of design 4.2.
      expect(box.getAllByRole('textbox')).toHaveLength(3);
    },
  );

  it('adds the partner, puts it on the line and says so (UC 4.4 bước 4)', async () => {
    const requests = answerPartners([], createdPartner);
    const { dialog, onPick, onClose, router } = await openDialog();

    await add(dialog);

    await findToast('Đã thêm đối tác DT00132');
    await expectClosed(onClose);
    expect(onPick.mock.calls).toEqual([
      [expect.objectContaining({ id: 'pt-132', code: 'DT00132' })],
    ]);
    expect(requests.searches).toHaveLength(1);
    expect(requests.bodies).toEqual([
      expect.objectContaining({
        source: 'QUICK_CREATE',
        code: null,
        kind: 'ORGANIZATION',
        name: TYPED_NAME,
        taxCode: '0101234567',
        isForeign: false,
        isCustomer: false,
        isSupplier: true,
        // What design 4.2 asks more of is left for the page of the partner.
        address: null,
        internalCompanyId: null,
      }),
    ]);
    // The voucher stays where it is.
    expect(router.state.location.pathname).toBe('/new');
  });

  it('adds the partner with the roles the user left it, and asks nothing about them (QT-33 c)', async () => {
    const requests = answerPartners([], {
      ...createdPartner,
      isCustomer: true,
      isSupplier: false,
    });
    const { dialog, onPick, onClose } = await openDialog({ account: PAYABLE }, Update);
    await userEvent.click(within(dialog).getByLabelText('Là nhà cung cấp'));
    await userEvent.click(within(dialog).getByLabelText('Là khách hàng'));

    await add(dialog);

    await findToast('Đã thêm đối tác DT00132');
    await expectClosed(onClose);
    expect(requests.bodies).toEqual([
      expect.objectContaining({ isCustomer: true, isSupplier: false }),
    ]);
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('tells one thing per "Thêm": what is left empty, the role, then the code (UC 4.2 5a to 5c)', async () => {
    const requests = answerPartners();
    answerCodeChecks(['NCC0001']);
    const { dialog, onPick } = await openDialog({ typedName: '' });
    await userEvent.click(within(dialog).getByLabelText('Là nhà cung cấp'));

    await press('Thêm', dialog);
    await waitFor(() => expect(listMessages()).toEqual([NAME_REQUIRED]));
    expect(within(dialog).getByLabelText('Mã số thuế')).toBeInvalid();
    await userEvent.type(within(dialog).getByLabelText('Tên đối tác'), TYPED_NAME);
    expect(listMessages()).toEqual([TAX_CODE_REQUIRED]);

    await add(dialog);
    await waitFor(() => expect(listMessages()).toEqual([ROLE_REQUIRED]));
    await userEvent.click(within(dialog).getByLabelText('Là khách hàng'));
    expect(listMessages()).toEqual([]);

    await userEvent.type(within(dialog).getByLabelText('Mã đối tác'), 'ncc0001');
    await press('Thêm', dialog);
    await waitFor(() => expect(listMessages()).toEqual([CODE_TAKEN]));
    expect(requests).toEqual({ searches: [], bodies: [] });
    expect(onPick).not.toHaveBeenCalled();
  });

  it('tells of a tax code in the wrong form, and adds nothing (UC 4.2 5d)', async () => {
    const requests = answerPartners();
    const { dialog } = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Mã số thuế'), '12345');

    await press('Thêm', dialog);

    await waitFor(() => expect(listMessages()).toEqual([TAX_CODE_FORMAT]));
    expect(requests).toEqual({ searches: [], bodies: [] });
  });

  it('asks no more for the tax code once the partner is an individual, or abroad (QT-04)', async () => {
    const { dialog } = await openDialog();
    const box = within(dialog);
    const kinds = within(box.getByRole('radiogroup', { name: 'Loại đối tác' }));

    await press('Thêm', dialog);
    await waitFor(() => expect(listMessages()).toEqual([TAX_CODE_REQUIRED]));
    await userEvent.click(kinds.getByRole('radio', { name: 'Cá nhân' }));
    await waitFor(() => expect(listMessages()).toEqual([]));
    await userEvent.click(kinds.getByRole('radio', { name: 'Tổ chức' }));
    await waitFor(() => expect(listMessages()).toEqual([TAX_CODE_REQUIRED]));
    await userEvent.click(box.getByLabelText('Đối tác ở nước ngoài'));

    await waitFor(() => expect(listMessages()).toEqual([]));
    expect(box.getByLabelText('Mã số thuế')).toBeValid();
  });

  it('asks an individual for an ID number, which may stay empty, and for no tax code', async () => {
    const requests = answerPartners([], createdPartner);
    const { dialog } = await openDialog();

    await userEvent.click(within(dialog).getByRole('radio', { name: 'Tổ chức' }));
    await userEvent.keyboard('{ArrowRight}');
    expect(within(dialog).getByRole('radio', { name: 'Cá nhân' })).toBeChecked();
    const identityNo = within(dialog).getByLabelText('Số giấy tờ');
    expect(identityNo).toHaveAttribute('placeholder', 'Số căn cước hoặc hộ chiếu');
    expect(identityNo).toHaveAccessibleDescription('Không bắt buộc');
    await userEvent.type(identityNo, '001090012345');
    await press('Thêm', dialog);

    await findToast('Đã thêm đối tác DT00132');
    expect(requests.bodies).toEqual([
      expect.objectContaining({ kind: 'INDIVIDUAL', taxCode: null, identityNo: '001090012345' }),
    ]);
  });

  it('closes on "Hủy" at once: the name and the role it opened with were typed by nobody (4d)', async () => {
    const { dialog, onPick, onClose } = await openDialog();

    await press('Hủy', dialog);

    await expectClosed(onClose);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('asks before it drops what was typed, on "Hủy" as on Escape (4d)', async () => {
    const { dialog, onPick, onClose } = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Mã số thuế'), '0101');

    await press('Hủy', dialog);
    await press('Ở lại', await screen.findByRole('dialog', { name: LEAVE_QUESTION }));
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);
    expect(within(dialog).getByLabelText('Mã số thuế')).toHaveValue('0101');
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.keyboard('{Escape}');
    await press('Vẫn rời đi', await screen.findByRole('dialog', { name: LEAVE_QUESTION }));
    await expectClosed(onClose);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('waits for the answer to "Thêm": no button, no Escape', async () => {
    const answer = Promise.withResolvers<undefined>();
    const requests = answerPartners([], createdPartner, answer.promise);
    const { dialog, onPick, onClose } = await openDialog();

    await add(dialog);

    expect(await within(dialog).findByRole('button', { name: 'Đang thêm…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);
    await userEvent.keyboard('{Escape}');
    expect(screen.getAllByRole('dialog')).toEqual([dialog]);

    await waitFor(() => expect(requests.bodies).toHaveLength(1));
    answer.resolve(undefined);
    await expectClosed(onClose);
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('waits for the answer about the code typed too, and tells no more of the "Thêm" before', async () => {
    const answer = Promise.withResolvers<undefined>();
    const codes = answerCodeChecks([], answer.promise);
    answerPartners([], createdPartner);
    server.use(
      http.post('*/partners', refusePartner(EApiErrorCode.PermissionDenied, 403), { once: true }),
    );
    const { dialog, onPick, onClose } = await openDialog();
    await add(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa lưu được đối tác');

    await userEvent.type(within(dialog).getByLabelText('Mã đối tác'), 'ncc0001');
    await press('Thêm', dialog);

    expect(await within(dialog).findByRole('button', { name: 'Đang thêm…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(listMessages()).toEqual([]);
    await waitFor(() => expect(codes).toEqual(['NCC0001']));
    answer.resolve(undefined);
    await expectClosed(onClose);
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('tells of the box emptied since, no more of the "Thêm" refused before', async () => {
    answerPartners();
    server.use(http.post('*/partners', refusePartner(EApiErrorCode.PermissionDenied, 403)));
    const { dialog } = await openDialog();
    await add(dialog);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Chưa lưu được đối tác');

    await userEvent.clear(within(dialog).getByLabelText('Mã số thuế'));
    await press('Thêm', dialog);

    await waitFor(() => expect(listMessages()).toEqual([TAX_CODE_REQUIRED]));
  });

  it('says that the partner is added once the voucher was left meanwhile, and picks nothing', async () => {
    const answer = Promise.withResolvers<undefined>();
    const requests = answerPartners([], createdPartner, answer.promise);
    const { dialog, onPick, onClose, router } = await openDialog();
    await add(dialog);
    await waitFor(() => expect(requests.bodies).toHaveLength(1));

    await act(async () => router.navigate('/elsewhere'));
    answer.resolve(undefined);

    await findToast('Đã thêm đối tác DT00132');
    expect(onPick).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/elsewhere');
  });

  it('says at the code box that another partner took the code meanwhile (5c)', async () => {
    answerPartners();
    server.use(http.post('*/partners', refusePartner(EApiErrorCode.PartnerCodeTaken, 409)));
    const { dialog, onPick } = await openDialog();
    await userEvent.type(within(dialog).getByLabelText('Mã đối tác'), 'ncc0001');

    await add(dialog);

    await waitFor(() => expect(listMessages()).toEqual([CODE_TAKEN]));
    expect(within(dialog).getByLabelText('Mã đối tác')).toBeInvalid();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('stays open and says why the partner was not saved', async () => {
    answerPartners();
    server.use(http.post('*/partners', refusePartner(EApiErrorCode.PermissionDenied, 403)));
    const { dialog, onPick } = await openDialog();

    await add(dialog);

    const alert = await within(dialog).findByRole('alert');
    expect(alert).toHaveTextContent('Chưa lưu được đối tác');
    expect(within(dialog).getByRole('button', { name: 'Thêm' })).toBeEnabled();
    expect(within(dialog).getByLabelText('Mã số thuế')).toHaveValue('0101234567');
    expect(onPick).not.toHaveBeenCalled();
  });

  it('gives its place to "Có phải là …?", and "Sửa lại" gives back what was typed (4a, QT-22 a)', async () => {
    const requests = answerPartners([existingSuggestion]);
    const { dialog, onPick } = await openDialog();
    await userEvent.click(within(dialog).getByLabelText('Là khách hàng'));
    await userEvent.click(within(dialog).getByLabelText('Đối tác ở nước ngoài'));

    await add(dialog);

    const duplicates = await screen.findByRole('dialog', { name: /Có phải là/ });
    expect(screen.getAllByRole('dialog')).toEqual([duplicates]);
    expect(duplicates).toHaveAccessibleName('Có phải là DT00125 Công ty TNHH Vật tư Minh An?');
    expect(duplicates).toHaveAccessibleDescription(
      `Đối tác vừa nhập giống đối tác đã có. Dùng đối tác này thì không thêm mới; tên "${TYPED_NAME}" ` +
        `lưu thành tên gọi khác. ${ENTRY_NOTE}`,
    );

    await press('Sửa lại', duplicates);

    const again = within(await screen.findByRole('dialog', { name: 'Thêm đối tác' }));
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(again.getByLabelText('Tên đối tác')).toHaveValue(TYPED_NAME);
    expect(again.getByLabelText('Mã số thuế')).toHaveValue('0101234567');
    expect(again.getByRole('radio', { name: 'Tổ chức' })).toBeChecked();
    expect(again.getByLabelText('Đối tác ở nước ngoài')).toBeChecked();
    expect(again.getByLabelText('Là khách hàng')).toBeChecked();
    expect(again.getByLabelText('Là nhà cung cấp')).toBeChecked();
    expect(requests.bodies).toEqual([]);
    expect(onPick).not.toHaveBeenCalled();
  });

  it('puts the partner chosen instead on the line and keeps the name typed (4a, QT-22 b)', async () => {
    const requests = answerPartners([existingSuggestion]);
    const aliases = answerAliases({ partner: { ...existingPartner, taxCode: null } });
    const { dialog, onPick, onClose } = await openDialog();

    await add(dialog);
    await press(USE_THIS, await screen.findByRole('dialog', { name: /Có phải là/ }));

    // Create alone: neither the tax code it lacks nor anything else is asked about (QT-22 c).
    await findToast(`Đã dùng DT00125. Tên ${TYPED_NAME} được lưu làm tên gọi khác`);
    await expectClosed(onClose);
    expect(onPick.mock.calls).toEqual([
      [expect.objectContaining({ id: 'pt-125', code: 'DT00125' })],
    ]);
    expect(aliases).toEqual([{ id: 'pt-125', body: { name: TYPED_NAME } }]);
    expect(requests.bodies).toEqual([]);
  });

  it('puts a partner stopped since it was offered on the line once it is used again (QT-22 g)', async () => {
    answerPartners([existingSuggestion]);
    const updates = answerPartnerUpdates({ partner: existingPartner });
    answerAliases({ partner: existingPartner });
    server.use(
      http.post('*/partners/:id/aliases', refusePartner(EApiErrorCode.PartnerInactive, 409), {
        once: true,
      }),
    );
    const { dialog, onPick, onClose } = await openDialog({}, Delete);

    await add(dialog);
    await press(USE_THIS, await screen.findByRole('dialog', { name: /Có phải là/ }));
    const question = await screen.findByRole('dialog', {
      name: 'Đối tác DT00125 đang Ngừng dùng. Dùng lại đối tác này?',
    });
    expect(onPick).not.toHaveBeenCalled();
    await press('Dùng lại', question);

    await findToast(`Đã dùng DT00125. Tên ${TYPED_NAME} được lưu làm tên gọi khác`);
    await expectClosed(onClose);
    expect(updates).toEqual([{ status: EPartnerStatus.Active }]);
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('asks about the partner chosen once it is on the line: what it lacks, then its role (4a, 4c)', async () => {
    answerPartners([existingSuggestion]);
    const lacking = { ...existingPartner, taxCode: null, isCustomer: true, isSupplier: false };
    answerAliases({ partner: lacking });
    const updates = answerPartnerUpdates({ partner: lacking });
    const { dialog, onPick, onClose } = await openDialog({}, Update);

    await add(dialog);
    await press(USE_THIS, await screen.findByRole('dialog', { name: /Có phải là/ }));

    const supplement = await screen.findByRole('dialog', { name: SUPPLEMENT_QUESTION });
    expect(screen.getAllByRole('dialog')).toEqual([supplement]);
    expect(onPick).toHaveBeenCalledTimes(1);
    await press('Bổ sung', supplement);

    await findToast('Đã bổ sung Mã số thuế cho DT00125');
    const role = await screen.findByRole('dialog', {
      name: 'Thêm tư cách Nhà cung cấp cho DT00125?',
    });
    expect(screen.getAllByRole('dialog')).toEqual([role]);
    await press('Thêm', role);

    await findToast('Đã thêm tư cách Nhà cung cấp cho DT00125');
    await expectClosed(onClose);
    expect(updates).toEqual([
      { taxCode: '0101234567', expectedUpdatedAt: partnerFixture.updatedAt },
      { isSupplier: true },
    ]);
    expect(onPick).toHaveBeenCalledTimes(1);
  });

  it('closes once both questions are answered "Bỏ qua", the partner still on the line', async () => {
    answerPartners([existingSuggestion]);
    answerAliases({
      partner: { ...existingPartner, taxCode: null, isCustomer: true, isSupplier: false },
    });
    const updates = answerPartnerUpdates();
    const { dialog, onPick, onClose } = await openDialog({}, Update);

    await add(dialog);
    await press(USE_THIS, await screen.findByRole('dialog', { name: /Có phải là/ }));
    await press('Bỏ qua', await screen.findByRole('dialog', { name: SUPPLEMENT_QUESTION }));
    await press('Bỏ qua', await screen.findByRole('dialog', { name: /Thêm tư cách/ }));

    await expectClosed(onClose);
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(updates).toEqual([]);
  });

  it.each([
    {
      // The pair is remembered as two partners: there is nothing to look at again (QT-22 e).
      who: 'an accountant',
      createdMergeSuggestions: [],
      said: 'Đã thêm đối tác DT00132',
    },
    {
      who: 'anyone else, with a merge suggestion for an accountant',
      createdMergeSuggestions: [
        {
          id: 'ms-1',
          other: { id: 'pt-125', code: 'DT00125', name: 'Công ty TNHH Vật tư Minh An' },
        },
      ],
      said: 'Đã thêm đối tác DT00132. Đã tạo đề xuất gộp để kế toán xem lại',
    },
  ])(
    'adds the partner on "Không phải, thêm đối tác mới" for $who (4a)',
    async ({ createdMergeSuggestions, said }) => {
      const requests = answerPartners([existingSuggestion], {
        ...createdPartner,
        createdMergeSuggestions,
      });
      const { dialog, onPick, onClose } = await openDialog();

      await add(dialog);
      await press(ADD_NEW, await screen.findByRole('dialog', { name: /Có phải là/ }));

      await findToast(said);
      await expectClosed(onClose);
      expect(onPick.mock.calls).toEqual([[expect.objectContaining({ id: 'pt-132' })]]);
      expect(requests.bodies).toEqual([
        expect.objectContaining({ source: 'QUICK_CREATE', notDuplicateOfIds: ['pt-125'] }),
      ]);
    },
  );
});
