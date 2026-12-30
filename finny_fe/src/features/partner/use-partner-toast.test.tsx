import {
  ECompanyRole,
  EPartnerCodeChangeStepStatus,
  EPartnerImportColumn,
  EPartnerImportRowAction,
  EPartnerImportRowReason,
  EPartnerImportRowResult,
} from '@finny/shared';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import {
  partnerBankAccountFixture,
  partnerCodeChangeApprovedFixture,
  partnerCodeChangeFixture,
  partnerFixture,
  partnerImportFixture,
  partnerImportPendingRowFixture,
  partnerMergeSuggestionMergedFixture,
  renderWithProviders,
} from '@/test-utils';

import { usePartnerToast } from './use-partner-toast';

import type {
  IPartnerCodeChange,
  IPartnerWithSavedAlias,
  IResolvedPartnerImportRow,
  ISavedPartner,
} from '@finny/shared';

type TSay = (toast: ReturnType<typeof usePartnerToast>) => void;

const Say = ({ say }: { say: TSay }) => {
  const toast = usePartnerToast();
  return (
    <button onClick={() => say(toast)} type="button">
      say
    </button>
  );
};

/** The partner DT00125 as a save answers with it, with one suggestion per code of `others`. */
const savePartner = (others: string[] = []): ISavedPartner => ({
  ...partnerFixture,
  code: 'DT00125',
  createdMergeSuggestions: others.map((code) => ({
    id: `pms-${code}`,
    other: { id: `pt-${code}`, code, name: code },
  })),
});

/** Row 5 of the example as a choice answers with it: DT00126 was added, unless told otherwise. */
const rowDecided = (
  change: Partial<IResolvedPartnerImportRow> = {},
): IResolvedPartnerImportRow => ({
  ...partnerImportPendingRowFixture,
  result: EPartnerImportRowResult.Imported,
  reason: null,
  partner: { id: 'pt-126', code: 'DT00126', name: 'Cty Minh An' },
  savedAlias: null,
  savedOldCode: null,
  createdMergeSuggestions: [],
  ...change,
});
const { CreateNew, Skip, UseExisting } = EPartnerImportRowAction;

/** The partner DT00125 as "Dùng đối tác này" answers with it. */
const usedPartner = (savedAlias: string | null): IPartnerWithSavedAlias => ({
  ...partnerFixture,
  code: 'DT00125',
  savedAlias,
});

const DT00125 = { code: 'DT00125' };
const DT00131 = { code: 'DT00131' };

/** The request with the step of the chief accountant, then the one of Tổng giám đốc, as given. */
const codeChangeWith = (
  chiefAccountant: EPartnerCodeChangeStepStatus,
  ceo: EPartnerCodeChangeStepStatus,
): IPartnerCodeChange => ({
  ...partnerCodeChangeFixture,
  steps: partnerCodeChangeFixture.steps.map((step) => ({
    ...step,
    status: step.role === ECompanyRole.Ceo ? ceo : chiefAccountant,
  })),
});
const { Approved, Rejected, Skipped, Undecided, Waiting } = EPartnerCodeChangeStepStatus;

/** The approver is still on the page of the request, which says the rest itself. */
const ON_PAGE = { isPageLeft: false };
const PAGE_LEFT = { isPageLeft: true };
const MISA_REMINDER = 'Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200';

const notDefaultAccount = { ...partnerBankAccountFixture, isDefault: false };

describe('usePartnerToast: the sentences of FIN-03, word for word', () => {
  it.each<[string, TSay]>([
    ['Đã xuất 6 đối tác ra Excel', (toast) => toast.showExported(6)],
    ['Đã xuất 1.234 đối tác ra Excel', (toast) => toast.showExported(1234)],
    ['Đã thêm đối tác DT00125', (toast) => toast.showCreated(savePartner())],
    [
      'Đã thêm đối tác DT00125. Đã tạo đề xuất gộp để kế toán xem lại',
      (toast) => toast.showCreated(savePartner(['NCC-07'])),
    ],
    ['Đã lưu đối tác DT00125', (toast) => toast.showSaved(savePartner())],
    [
      'Đã lưu. Đối tác này có dấu hiệu trùng với NCC-07, đã tạo đề xuất gộp để kế toán xem lại',
      (toast) => toast.showSaved(savePartner(['NCC-07'])),
    ],
    [
      'Đã dùng DT00125. Tên Cty Minh An được lưu làm tên gọi khác',
      (toast) => toast.showUsedExisting(usedPartner('Cty Minh An')),
    ],
    ['Đã dùng DT00125', (toast) => toast.showUsedExisting(usedPartner(null))],
    ['Đã xóa mã cũ DT00131', (toast) => toast.showOldCodeRemoved('DT00131')],
    [
      'Đã thêm tư cách Nhà cung cấp cho KH-03',
      (toast) => toast.showRoleAdded({ code: 'KH-03' }, 'supplier'),
    ],
    ['Đã thêm tư cách Khách hàng cho DT00125', (toast) => toast.showRoleAdded(DT00125, 'customer')],
    [
      'Đã bổ sung Mã số thuế cho DT00125',
      (toast) => toast.showSupplemented(savePartner(), 'taxCode'),
    ],
    ['Đã ngừng dùng đối tác DT00131', (toast) => toast.showDeactivated(DT00131)],
    ['Đã dùng lại đối tác DT00131', (toast) => toast.showReactivated(DT00131)],
    ['Đã xóa đối tác DT00131', (toast) => toast.showDeleted(DT00131)],
    [
      'Đã thêm tài khoản Vietcombank, số cuối 7890',
      (toast) => toast.showBankAccountDone('added', partnerBankAccountFixture),
    ],
    [
      'Đã lưu tài khoản Vietcombank, số cuối 7890',
      (toast) => toast.showBankAccountDone('saved', partnerBankAccountFixture),
    ],
    [
      'Đã ngừng dùng tài khoản Vietcombank, số cuối 7890',
      (toast) => toast.showBankAccountDone('deactivated', partnerBankAccountFixture),
    ],
    [
      'Đã dùng lại tài khoản Vietcombank, số cuối 7890',
      (toast) => toast.showBankAccountDone('reactivated', notDefaultAccount),
    ],
    [
      'Đã xóa tài khoản Vietcombank, số cuối 7890',
      (toast) => toast.showBankAccountDone('deleted', partnerBankAccountFixture),
    ],
    [
      'Đã lưu thiết lập của DT00125 tại Mindra',
      (toast) => toast.showSettingSaved(DT00125, { name: 'Mindra' }),
    ],
    [
      'Đã xóa tên gọi khác Cty Thiết bị An Phú',
      (toast) => toast.showAliasRemoved('Cty Thiết bị An Phú'),
    ],
    [
      'Đã thêm nhóm VT Vật tư xây dựng',
      (toast) => toast.showGroupAdded({ code: 'VT', name: 'Vật tư xây dựng' }),
    ],
    ['Đã sửa nhóm VT', (toast) => toast.showGroupSaved({ code: 'VT' })],
    ['Đã xóa nhóm VT', (toast) => toast.showGroupDeleted({ code: 'VT' })],
    [
      'Đã thêm đề xuất gộp DT00131 với DT00125. Kế toán sẽ xem và quyết',
      (toast) => toast.showMergeSuggested(DT00131, DT00125),
    ],
    [
      'Đã ghi DT00131 và DT00125 không phải một đối tượng. ' +
        'Hệ thống sẽ không tự đề xuất cặp này nữa',
      (toast) => toast.showMergeRejected(DT00131, DT00125),
    ],
    [
      'Đã rút đề nghị đổi mã DT00126 thành DT00200',
      (toast) => toast.showCodeChangeWithdrawn(partnerCodeChangeFixture),
    ],
    [
      'Đã duyệt bước Tổng giám đốc. Mã đổi thành DT00200',
      (toast) =>
        toast.showCodeChangeApproved(codeChangeWith(Approved, Approved), ECompanyRole.Ceo, ON_PAGE),
    ],
    [
      'Đã duyệt bước kế toán trưởng. Mã đổi thành DT00200',
      (toast) =>
        toast.showCodeChangeApproved(
          codeChangeWith(Approved, Skipped),
          ECompanyRole.ChiefAccountant,
          ON_PAGE,
        ),
    ],
    [
      'Đã từ chối yêu cầu đổi mã DT00126 thành DT00200. Người gửi đã được báo',
      (toast) => toast.showCodeChangeRejected(partnerCodeChangeFixture),
    ],
  ])('says "%s"', async (sentence, say) => {
    renderWithProviders(<Say say={say} />, { locale: 'vi' });

    await userEvent.click(screen.getByRole('button', { name: 'say' }));

    expect(screen.getByText(sentence)).toBeVisible();
  });

  it.each([
    ['an account added', 'added', {}, 'Đã thêm', ''],
    [
      'one added to a partner in the books',
      'added',
      { hasPostedEntry: true },
      'Đã thêm',
      'Đã báo Tổng giám đốc',
    ],
    [
      'one used again that became the default',
      'reactivated',
      {},
      'Đã dùng lại',
      'Tài khoản mặc định là Vietcombank, số cuối 7890',
    ],
    [
      'such a one of a partner in the books',
      'reactivated',
      { hasPostedEntry: true },
      'Đã dùng lại',
      'Tài khoản mặc định là Vietcombank, số cuối 7890. Đã báo Tổng giám đốc',
    ],
    [
      'one used again beside the default',
      'reactivated',
      { hasPostedEntry: true, isDefault: false },
      'Đã dùng lại',
      '',
    ],
    // It was the default before the save.
    ['one saved', 'saved', { hasPostedEntry: true }, 'Đã lưu', ''],
    // No other account took the flag, or none was told of here.
    ['one taken out of use', 'deactivated', { hasPostedEntry: true }, 'Đã ngừng dùng', ''],
    ['one deleted', 'deleted', { hasPostedEntry: true }, 'Đã xóa', ''],
  ] as const)(
    'tells under %s what came with it (UC 4.5 steps 3 and 5, QT-07 e)',
    async (_case, action, change, done, more) => {
      const account = { ...partnerBankAccountFixture, ...change };
      renderWithProviders(<Say say={(toast) => toast.showBankAccountDone(action, account)} />, {
        locale: 'vi',
      });

      await userEvent.click(screen.getByRole('button', { name: 'say' }));

      expect(screen.getByRole('status').textContent).toBe(
        `${done} tài khoản Vietcombank, số cuối 7890${more}`,
      );
    },
  );

  it.each([
    ['', {}],
    ['. Đã báo Tổng giám đốc', { hasPostedEntry: true }],
  ])(
    'tells where the default went from one taken out of use (UC 4.5 step 5)%s',
    async (more, change) => {
      const stopped = { ...partnerBankAccountFixture, ...change };
      const next = { ...partnerBankAccountFixture, id: 'pba-2', accountNo: '19034567894999' };
      renderWithProviders(
        <Say say={(toast) => toast.showBankAccountDone('deactivated', stopped, next)} />,
        { locale: 'vi' },
      );

      await userEvent.click(screen.getByRole('button', { name: 'say' }));

      expect(screen.getByRole('status').textContent).toBe(
        'Đã ngừng dùng tài khoản Vietcombank, số cuối 7890' +
          `Tài khoản mặc định chuyển sang Vietcombank, số cuối 4999${more}`,
      );
    },
  );

  it.each([
    [
      'a partner added',
      CreateNew,
      {},
      'Đã thêm đối tác DT00126 từ dòng 5 của lượt nhập DanhBaDoiTac-MISA.xlsx',
    ],
    [
      'one added beside its suggestions by whoever is no accountant',
      CreateNew,
      { createdMergeSuggestions: savePartner(['DT00125', 'DT00127']).createdMergeSuggestions },
      'Đã thêm đối tác DT00126 từ dòng 5 của lượt nhập DanhBaDoiTac-MISA.xlsx' +
        'Đã tạo đề xuất gộp để kế toán xem lại',
    ],
    [
      'a partner used',
      UseExisting,
      { result: EPartnerImportRowResult.Skipped, savedAlias: 'Cty Minh An' },
      'Đã dùng DT00126. Tên Cty Minh An được lưu làm tên gọi khác',
    ],
    [
      'a row skipped',
      Skip,
      { result: EPartnerImportRowResult.Skipped, partner: null },
      'Đã bỏ qua dòng 5 của lượt nhập DanhBaDoiTac-MISA.xlsx',
    ],
  ])(
    'tells what became of a row of an import: %s (UC 4.6 step 6)',
    async (_case, action, change, sentence) => {
      const decided = { action, run: partnerImportFixture, row: rowDecided(change) };
      renderWithProviders(
        <Say say={(toast) => toast.showImportRowDecided(decided, { isListLeft: false })} />,
        { locale: 'vi' },
      );

      await userEvent.click(screen.getByRole('button', { name: 'say' }));

      expect(screen.getByRole('status').textContent).toBe(sentence);
    },
  );

  it.each([
    ['leaves a row that added no partner to the cards it waited in', false, []],
    [
      'tells a row that added no partner once its cards were left',
      true,
      [
        'Dòng 5, lượt nhập DanhBaDoiTac-MISA.xlsx (Excel, 05/01/2027 09:00) ' +
          'không thêm được đối tác và chuyển sang Lỗi. Lý do: Nhóm đối tác VT đang ngừng dùng. ' +
          'Hãy ghi nhóm khác hoặc dùng lại nhóm trước khi nhập',
      ],
    ],
  ])('%s', async (_case, isListLeft, sentences) => {
    const row = rowDecided({
      result: EPartnerImportRowResult.Error,
      reason: {
        code: EPartnerImportRowReason.GroupInactive,
        column: EPartnerImportColumn.GroupCodes,
        value: 'VT',
      },
      partner: null,
    });
    const decided = { action: CreateNew, run: partnerImportFixture, row };
    renderWithProviders(
      <Say say={(toast) => toast.showImportRowDecided(decided, { isListLeft })} />,
      { locale: 'vi' },
    );

    await userEvent.click(screen.getByRole('button', { name: 'say' }));

    expect(screen.queryAllByRole('alert').map(({ textContent }) => textContent)).toEqual(sentences);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('tells a merge, and what to do in MISA under it (UC 4.9 step 7)', async () => {
    const { decision } = partnerMergeSuggestionMergedFixture;
    if (!decision) throw new Error('The fixture is a pair already merged');
    renderWithProviders(<Say say={(toast) => toast.showMerged(decision)} />, { locale: 'vi' });

    await userEvent.click(screen.getByRole('button', { name: 'say' }));

    expect(
      screen.getByText('Đã gộp DT00131 vào DT00125, chuyển 0 chứng từ chưa ghi sổ'),
    ).toBeVisible();
    expect(screen.getByText('Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125')).toBeVisible();
  });

  // The same press again is answered with the request as it is now (FIN-01 mục 6 dòng 12).
  it.each([
    ['waits for the next step', Waiting],
    ['was approved at the next step', Approved],
    ['was rejected at the next step', Rejected],
    ['was withdrawn', Undecided],
  ])('says where an approval sent a request that %s since', async (_case, ceo) => {
    const change = codeChangeWith(Approved, ceo);
    renderWithProviders(
      <Say
        say={(toast) =>
          toast.showCodeChangeApproved(change, ECompanyRole.ChiefAccountant, PAGE_LEFT)
        }
      />,
      { locale: 'vi' },
    );

    await userEvent.click(screen.getByRole('button', { name: 'say' }));

    expect(
      screen.getByText('Đã duyệt bước kế toán trưởng. Yêu cầu chuyển sang Tổng giám đốc Hoàn Long'),
    ).toBeVisible();
  });

  it.each([
    ['reminds of MISA once the page that would is left', PAGE_LEFT, 1],
    ['leaves the reminder of MISA to the page while it is there', ON_PAGE, 0],
  ])('%s (UC 4.10 8)', async (_case, where, reminders) => {
    renderWithProviders(
      <Say
        say={(toast) =>
          toast.showCodeChangeApproved(partnerCodeChangeApprovedFixture, ECompanyRole.Ceo, where)
        }
      />,
      { locale: 'vi' },
    );

    await userEvent.click(screen.getByRole('button', { name: 'say' }));

    expect(screen.getByText('Đã duyệt bước Tổng giám đốc. Mã đổi thành DT00200')).toBeVisible();
    expect(screen.queryAllByText(MISA_REMINDER)).toHaveLength(reminders);
  });
});
