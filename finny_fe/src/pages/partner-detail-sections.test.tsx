import { EPartnerStatus, EPermissionAction, maskPartnerNumber } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Link, Route, Routes } from 'react-router';

import { sessionOptions } from '@/features/auth';
import {
  fin03Cells,
  individualBankAccountFixture,
  individualPartnerFixture,
  individualRevealedNumbersFixture,
  partnerAliasFixtures,
  partnerBankAccountFixture,
  partnerCodeChangeSummaryFixtures,
  partnerFixture,
  partnerMergeFixtures,
  partnerMergeSuggestionMergedFixture,
  partnerProvenanceFixture,
  renderWithProviders,
  server,
  signInWith,
  stubModalDialogs,
  stubViewportWidth,
} from '@/test-utils';

import { PartnerDetailPage } from './partner-detail-page';
import { RouteError } from './route-error';

import type { IPartner, IPartnerBankAccount } from '@finny/shared';

const ACCOUNT_NO = '0021000987654';
const MASKED_ACCOUNT_NO = maskPartnerNumber(ACCOUNT_NO);
const ID_NO = '001090012345';
const MASKED_ID_NO = maskPartnerNumber(ID_NO);

const serve = (partner: IPartner, accounts: IPartnerBankAccount[]): void => {
  server.use(
    http.get('*/partners/:id', () => HttpResponse.json(partner)),
    http.get('*/partners/:id/aliases', () => HttpResponse.json(partnerAliasFixtures)),
    http.get('*/partners/:id/provenance', () => HttpResponse.json(partnerProvenanceFixture)),
    http.get('*/partners/:id/code-changes', () =>
      HttpResponse.json(partnerCodeChangeSummaryFixtures),
    ),
    http.get('*/partners/:id/bank-accounts', () => HttpResponse.json(accounts)),
    http.get('*/partners/:id/merges', () => HttpResponse.json(partnerMergeFixtures)),
  );
};

/** The page of `partner` once everything on it, and the session, is read. */
const openPage = async (
  partner: IPartner,
  {
    permissions = fin03Cells(EPermissionAction.Update),
    accounts = [individualBankAccountFixture],
  } = {},
) => {
  signInWith(permissions);
  serve(partner, accounts);
  const result = renderWithProviders(
    <Routes>
      <Route element={<PartnerDetailPage />} path="catalogs/partners/:id" />
      <Route
        element={<Link to={`/catalogs/partners/${partner.id}`}>back to the partner</Link>}
        path="elsewhere"
      />
    </Routes>,
    { route: `/catalogs/partners/${partner.id}`, locale: 'vi', errorElement: <RouteError /> },
  );
  await screen.findByRole('heading', { level: 1, name: `${partner.code} ${partner.name}` });
  await result.queryClient.query(sessionOptions);
  await waitFor(() => expect(result.queryClient.isFetching()).toBe(0));
  return result;
};

const getCard = (name: string): HTMLElement => screen.getByRole('region', { name });
/** "Hiện" or "Ẩn" of `card`, whatever number it stands by. */
const getToggles = (card: string, word: 'Hiện' | 'Ẩn'): HTMLElement[] =>
  within(getCard(card)).queryAllByRole('button', { name: new RegExp(`^${word}`) });

/** "Sửa" in the menu of the one account the partner has, and the dialog it opens. */
const openEditAccount = async (): Promise<HTMLElement> => {
  await userEvent.click(
    within(getCard('Tài khoản ngân hàng')).getByRole('button', { name: /^Sửa Vietcombank/ }),
  );
  await userEvent.click(screen.getByRole('menuitem', { name: 'Sửa' }));
  return screen.getByRole('dialog', { name: 'Sửa tài khoản' });
};

/** Counts what the backend was asked to show: each is a line of its log. */
const countReveals = (): string[] => {
  const asked: string[] = [];
  server.use(
    http.post('*/partners/:id/reveal', ({ params }) => {
      asked.push(String(params.id));
      return HttpResponse.json(individualRevealedNumbersFixture);
    }),
  );
  return asked;
};

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
  Element.prototype.scrollIntoView = vi.fn();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('The sections of the partner page (UC 4.3, design 4.3)', () => {
  it('come in the order drawn', async () => {
    await openPage(partnerFixture);

    expect(
      screen.getAllByRole('region').map((card) => within(card).getByRole('heading').textContent),
    ).toEqual([
      'Thông tin chung',
      'Yêu cầu đổi mã',
      'Tên gọi khác',
      'Tài khoản ngân hàng',
      'Thiết lập theo pháp nhân',
      'Tệp đính kèm (0)',
      'Lịch sử gộp',
      'Lịch sử thay đổi',
    ]);
  });

  it('US-04 H20 remind of MISA under the title once a merge has led here, never from a link', async () => {
    const reminder = 'Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125';
    const { router } = await openPage(partnerFixture);
    expect(screen.queryByText(reminder)).not.toBeInTheDocument();

    const { pathname } = router.state.location;
    await act(async () =>
      router.navigate(
        { pathname, hash: '#merge-history' },
        { state: { mergeDone: partnerMergeSuggestionMergedFixture.decision } },
      ),
    );

    expect(screen.getByText(reminder)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Lịch sử gộp' })).toHaveFocus();
    await act(async () => router.navigate({ pathname, hash: '#merge-history' }));
    expect(screen.queryByText(reminder)).not.toBeInTheDocument();
  });

  it('lead from an old code to its request, on the same page', async () => {
    const { router } = await openPage(partnerFixture);

    await userEvent.click(
      within(getCard('Thông tin chung')).getByRole('link', { name: 'DT00126' }),
    );

    expect(within(getCard('Yêu cầu đổi mã')).getByRole('link', { name: 'DT00126' })).toHaveFocus();
    expect(router.state.location).toMatchObject({
      pathname: '/catalogs/partners/pt-1',
      hash: '#code-change-pcc-20',
    });
  });
});

describe('"Hiện" of the numbers of a person (QT-34 b)', () => {
  it('shows those of every card at once, and "Ẩn" of any card masks them all', async () => {
    const asked = countReveals();
    await openPage(individualPartnerFixture);
    const row = within(getCard('Tài khoản ngân hàng')).getByRole('row', { name: /Vietcombank/ });
    // The column may be too narrow for a long number: its cell says it whole, masked or not.
    expect(within(row).getByTitle(MASKED_ACCOUNT_NO)).toHaveTextContent(MASKED_ACCOUNT_NO);

    const [show] = getToggles('Tài khoản ngân hàng', 'Hiện');
    if (!show) throw new Error('No "Hiện" by the accounts');
    expect(show).toHaveAccessibleName('Hiện Số tài khoản');
    await userEvent.click(show);

    expect(await within(row).findByTitle(ACCOUNT_NO)).toHaveTextContent(ACCOUNT_NO);
    expect(getCard('Thông tin chung')).toHaveTextContent(ID_NO);
    expect(getToggles('Thông tin chung', 'Hiện')).toHaveLength(0);
    expect(getToggles('Thông tin chung', 'Ẩn')).toHaveLength(3);

    await userEvent.click(screen.getByRole('button', { name: 'Ẩn Số giấy tờ' }));

    expect(row).toHaveTextContent(MASKED_ACCOUNT_NO);
    expect(getCard('Thông tin chung')).toHaveTextContent(MASKED_ID_NO);
    expect(asked).toEqual([individualPartnerFixture.id]);
  });

  it('masks the account again in "Sửa tài khoản", with a "Hiện" that counts by itself (QT-34 c)', async () => {
    const asked = countReveals();
    await openPage(individualPartnerFixture);
    await userEvent.click(screen.getByRole('button', { name: 'Hiện Số tài khoản' }));
    const accounts = within(getCard('Tài khoản ngân hàng'));
    const row = accounts.getByRole('row', { name: /Vietcombank/ });
    await waitFor(() => expect(row).toHaveTextContent(ACCOUNT_NO));

    const dialog = within(await openEditAccount());
    const number = dialog.getByLabelText('Số tài khoản');
    expect(number).toHaveValue(MASKED_ACCOUNT_NO);
    // Not "Hiện", which comes before it: a key pressed there would write a line of the log.
    await waitFor(() => expect(dialog.getByLabelText('Chủ tài khoản')).toHaveFocus());

    await userEvent.click(dialog.getByRole('button', { name: 'Hiện Số tài khoản' }));
    await waitFor(() => expect(number).toHaveValue(ACCOUNT_NO));
    expect(number).toBeDisabled();
    expect(asked).toEqual([individualPartnerFixture.id, individualPartnerFixture.id]);

    await userEvent.click(dialog.getByRole('button', { name: 'Ẩn Số tài khoản' }));
    expect(number).toHaveValue(MASKED_ACCOUNT_NO);
    expect(row).toHaveTextContent(ACCOUNT_NO);
    expect(asked).toHaveLength(2);
  });

  it('says over "Sửa tài khoản" why the number could not be shown', async () => {
    await openPage(individualPartnerFixture);
    const dialog = within(await openEditAccount());
    server.use(http.post('*/partners/:id/reveal', () => HttpResponse.error()));

    await userEvent.click(dialog.getByRole('button', { name: 'Hiện Số tài khoản' }));

    expect(
      await dialog.findByText('Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.'),
    ).toBeInTheDocument();
    expect(dialog.getByLabelText('Số tài khoản')).toHaveValue(MASKED_ACCOUNT_NO);
  });

  it('is not in "Sửa tài khoản" of an organization, whose number shows in full (QT-34 d)', async () => {
    await openPage(partnerFixture, { accounts: [partnerBankAccountFixture] });

    const dialog = within(await openEditAccount());

    expect(dialog.getByLabelText('Số tài khoản')).toHaveValue(partnerBankAccountFixture.accountNo);
    expect(dialog.queryByRole('button', { name: /^Hiện/ })).not.toBeInTheDocument();
  });

  it('masks them all again once an account was added, its number too (QT-34 c)', async () => {
    const asked = countReveals();
    await openPage(individualPartnerFixture);
    await userEvent.click(screen.getByRole('button', { name: 'Hiện Số tài khoản' }));
    await waitFor(() => expect(getCard('Tài khoản ngân hàng')).toHaveTextContent(ACCOUNT_NO));

    await userEvent.click(screen.getByRole('button', { name: 'Thêm tài khoản' }));
    const dialog = screen.getByRole('dialog', { name: 'Thêm tài khoản' });
    await userEvent.click(within(dialog).getByRole('combobox', { name: 'Ngân hàng' }));
    await userEvent.click(await screen.findByRole('option', { name: /^Vietcombank/ }));
    await userEvent.type(within(dialog).getByLabelText('Số tài khoản'), '19012345674999');
    await userEvent.type(within(dialog).getByLabelText('Chủ tài khoản'), 'NGUYEN VAN AN');
    const added: IPartnerBankAccount = {
      ...individualBankAccountFixture,
      id: 'pba-131',
      accountNo: maskPartnerNumber('19012345674999'),
      isDefault: false,
    };
    server.use(
      http.post('*/partners/:id/bank-accounts', () => HttpResponse.json(added, { status: 201 })),
    );
    serve(individualPartnerFixture, [individualBankAccountFixture, added]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    const accounts = getCard('Tài khoản ngân hàng');
    expect(within(accounts).getByTitle(MASKED_ACCOUNT_NO)).toBeInTheDocument();
    expect(within(accounts).getByTitle(added.accountNo)).toBeInTheDocument();
    expect(getToggles('Tài khoản ngân hàng', 'Hiện')).toHaveLength(1);
    expect(getCard('Thông tin chung')).toHaveTextContent(MASKED_ID_NO);
    expect(asked).toHaveLength(1);
  });

  it('masks the numbers again once the page was left', async () => {
    const asked = countReveals();
    const { router } = await openPage(individualPartnerFixture);
    await userEvent.click(screen.getByRole('button', { name: 'Hiện Số giấy tờ' }));
    await screen.findByRole('button', { name: 'Ẩn Số giấy tờ' });

    await act(async () => router.navigate('/elsewhere'));
    await userEvent.click(screen.getByRole('link', { name: 'back to the partner' }));

    expect(await screen.findByRole('button', { name: 'Hiện Số giấy tờ' })).toBeInTheDocument();
    expect(getCard('Thông tin chung')).toHaveTextContent(MASKED_ID_NO);
    expect(asked).toHaveLength(1);
  });

  it('is there on the page of a merged partner, whose other names only read (1a)', async () => {
    await openPage({
      ...individualPartnerFixture,
      status: EPartnerStatus.Merged,
      mergedInto: { id: 'pt-125', code: 'DT00125', name: 'Nguyễn Văn An' },
    });

    expect(getToggles('Thông tin chung', 'Hiện')).toHaveLength(3);
    expect(getToggles('Tài khoản ngân hàng', 'Hiện')).toHaveLength(1);
    expect(within(getCard('Tên gọi khác')).queryByRole('button')).not.toBeInTheDocument();
  });

  it('is not there for a user who may only view', async () => {
    await openPage(individualPartnerFixture, { permissions: fin03Cells() });

    expect(getCard('Thông tin chung')).toHaveTextContent(MASKED_ID_NO);
    expect(screen.queryByRole('button', { name: /^Hiện/ })).not.toBeInTheDocument();
  });

  it('is not by the accounts of a person who has none', async () => {
    await openPage(individualPartnerFixture, { accounts: [] });

    expect(getCard('Tài khoản ngân hàng')).toHaveTextContent('Chưa có tài khoản ngân hàng');
    expect(getToggles('Tài khoản ngân hàng', 'Hiện')).toHaveLength(0);
    expect(getToggles('Thông tin chung', 'Hiện')).toHaveLength(3);
  });
});
