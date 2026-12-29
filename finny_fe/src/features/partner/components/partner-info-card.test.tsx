import { useState } from 'react';

import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EAuditObjectType,
  EPartnerKind,
  EPartnerSource,
  EPermissionAction,
} from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  fin03Cells,
  hoanLongFixture,
  individualPartnerFixture,
  individualRevealedNumbersFixture,
  partnerFixture,
  partnerProvenanceFixture,
  quickCreatePartnerFixture,
  renderWithProviders,
  server,
  signInWith,
} from '@/test-utils';
import { findToast } from '@/test-utils/toast';

import { usePartnerNumberReveal } from '../use-partner-number-reveal';
import { PartnerInfoCard } from './partner-info-card';

import type { IPartner, IPartnerProvenance } from '@finny/shared';

import type { TLocale } from '@/i18n';

/** The card with "Hiện" of the page. */
const InfoCard = ({ partner }: { partner: IPartner }) => (
  <main>
    <PartnerInfoCard partner={partner} reveal={usePartnerNumberReveal(partner)} />
  </main>
);

const renderCard = (partner: IPartner = partnerFixture, locale: TLocale = 'vi') =>
  renderWithProviders(<InfoCard partner={partner} />, { locale });

const answerProvenance = (provenance: IPartnerProvenance) => {
  server.use(http.get('*/partners/:id/provenance', () => HttpResponse.json(provenance)));
};

const getCard = (title = 'Thông tin chung'): HTMLElement =>
  screen.getByRole('region', { name: title });

const getLabels = (): (string | null)[] =>
  within(getCard())
    .getAllByRole('term')
    .map((term) => term.textContent);

/** The box that shows the value under `label`. */
const getValue = (label: string): HTMLElement => {
  const value = within(getCard()).getByText(label, { selector: 'dt' }).nextElementSibling;
  if (!(value instanceof HTMLElement)) throw new Error(`Nothing under "${label}"`);
  return value;
};

/** The codes of "Mã cũ" once they are read, a line each. */
const findOldCodes = async (): Promise<(string | null)[]> => {
  const list = await within(getValue('Mã cũ')).findByRole('list');
  return within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent);
};

describe('PartnerInfoCard (UC 4.3 step 1, design 4.3)', () => {
  it('shows every field of the partner in the order drawn', async () => {
    renderCard({
      ...partnerFixture,
      shortName: 'An Phát',
      isForeign: true,
      isCustomer: true,
      address: '12 Láng Hạ, Đống Đa, Hà Nội',
      phone: '0243 123 4567',
      email: 'ketoan@anphat.test',
      contactName: 'Nguyễn Thị Lan',
      payableCreditDays: 45,
      groups: [
        { id: 'pg-1', code: 'VPP', name: 'Văn phòng phẩm' },
        { id: 'pg-2', code: 'VT', name: 'Vật tư xây dựng' },
      ],
      note: 'Chỉ nhận chuyển khoản',
      createdAt: '2027-01-05T02:20:00.000Z',
    });

    expect(getLabels()).toEqual([
      'Mã đối tác',
      'Tên đối tác',
      'Tên viết tắt',
      'Loại đối tác',
      'Nước ngoài',
      'Mã số thuế',
      'Là khách hàng',
      'Là nhà cung cấp',
      'Công ty trong nhóm',
      'Địa chỉ',
      'Email',
      'Điện thoại',
      'Người liên hệ',
      'Số ngày được nợ mặc định',
      'Nhóm đối tác',
      'Ghi chú',
      'Nguồn tạo',
      'Ngày tạo',
      'Mã cũ',
    ]);
    await waitFor(() => expect(getValue('Mã cũ')).toHaveTextContent('—'));
    expect(getLabels().map((label) => getValue(label ?? '').textContent)).toEqual([
      'NCC0001',
      'An Phat Paper Co., Ltd',
      'An Phát',
      'Tổ chức',
      'Có',
      '0101234567',
      'Có',
      'Có',
      'Không',
      '12 Láng Hạ, Đống Đa, Hà Nội',
      'ketoan@anphat.test',
      '0243 123 4567',
      'Nguyễn Thị Lan',
      // UC 4.3: "Phải thu: trống · Phải trả: 45".
      'Phải thu: trống · Phải trả: 45',
      'VPP Văn phòng phẩm, VT Vật tư xây dựng',
      'Chỉ nhận chuyển khoản',
      'Nhập tay',
      '05/01/2027 09:20',
      '—',
    ]);
  });

  it('says "—" where the partner has nothing', async () => {
    renderCard({ ...partnerFixture, isSupplier: false, taxCode: null, groups: [] });

    expect(getValue('Là khách hàng')).toHaveTextContent('Không');
    expect(getValue('Là nhà cung cấp')).toHaveTextContent('Không');
    [
      'Tên viết tắt',
      'Mã số thuế',
      'Địa chỉ',
      'Email',
      'Điện thoại',
      'Người liên hệ',
      'Nhóm đối tác',
      'Ghi chú',
    ].forEach((label) => {
      expect(getValue(label).textContent, label).toBe('—');
    });
    await waitFor(() => expect(getValue('Mã cũ').textContent).toBe('—'));
  });

  it('tells a term of 0 days from no term (table 4.2)', () => {
    renderCard({ ...partnerFixture, receivableCreditDays: 0, payableCreditDays: null });

    expect(getValue('Số ngày được nợ mặc định')).toHaveTextContent('Phải thu: 0 · Phải trả: trống');
  });

  it('names the company of the group a partner stands for', () => {
    renderCard({
      ...partnerFixture,
      internalCompany: { id: 'co-2', code: 'MD', name: 'Mindra' },
    });

    expect(getValue('Công ty trong nhóm')).toHaveTextContent('Mindra');
  });

  it('has the ID number of a person, and those a merge brought once there is one (QT-13.3 f)', () => {
    const { unmount } = renderCard({ ...individualPartnerFixture, otherIdentityNos: [] });
    expect(getLabels().slice(-2)).toEqual(['Mã cũ', 'Số giấy tờ']);
    unmount();

    renderCard({ ...individualPartnerFixture, identityNo: null });
    expect(getLabels().slice(-3)).toEqual(['Mã cũ', 'Số giấy tờ', 'Số giấy tờ khác']);
    expect(getValue('Số giấy tờ').textContent).toBe('—');
    expect(getValue('Số giấy tờ khác')).toHaveTextContent('********4567');
  });
});

describe('PartnerInfoCard: where the partner comes from (UC 4.3 step 1)', () => {
  it.each([
    [EPartnerSource.Manual, 'Nhập tay'],
    [EPartnerSource.QuickCreate, 'Tạo nhanh'],
    // Added by an import before Finny kept which one.
    [EPartnerSource.Excel, 'Nhập Excel'],
  ])('says it for the source %s', (source, text) => {
    renderCard({ ...quickCreatePartnerFixture, source });

    expect(getValue('Nguồn tạo').textContent).toBe(text);
  });

  it('names the import, which leads to its result for a holder of the Create cell', async () => {
    signInWith(fin03Cells(EPermissionAction.Create));
    answerProvenance(partnerProvenanceFixture);
    renderCard({ ...partnerFixture, source: EPartnerSource.Excel });

    expect(
      await screen.findByRole('link', { name: 'DanhBaDoiTac-MISA.xlsx, 05/01/2027' }),
    ).toHaveAttribute('href', '/catalogs/partners/import?run=pi-7');
    expect(getValue('Nguồn tạo').textContent).toBe(
      'Nhập Excel (DanhBaDoiTac-MISA.xlsx, 05/01/2027)',
    );
  });

  it('names the import as plain text for anyone else: the page is not open to them', async () => {
    signInWith(fin03Cells(EPermissionAction.Update));
    answerProvenance(partnerProvenanceFixture);
    renderCard({ ...partnerFixture, source: EPartnerSource.Excel });

    await waitFor(() =>
      expect(getValue('Nguồn tạo').textContent).toBe(
        'Nhập Excel (DanhBaDoiTac-MISA.xlsx, 05/01/2027)',
      ),
    );
    expect(within(getValue('Nguồn tạo')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('leads from an old code to its request or to the partner merged', async () => {
    answerProvenance(partnerProvenanceFixture);
    renderCard();

    expect(await findOldCodes()).toEqual(['DT00126', 'DT00131 (đã gộp vào đối tác này)']);
    expect(screen.getByRole('link', { name: 'DT00126' })).toHaveAttribute(
      'href',
      '/#code-change-pcc-20',
    );
    expect(screen.getByRole('link', { name: 'DT00131' })).toHaveAttribute(
      'href',
      '/catalogs/partners/pt-131',
    );
  });

  it('shows an old code that leads nowhere as plain text', async () => {
    answerProvenance({
      importedFrom: null,
      oldCodes: [{ code: 'DT00099', codeChangeId: null, mergedPartner: null }],
    });
    renderCard();

    expect(await findOldCodes()).toEqual(['DT00099']);
    expect(within(getValue('Mã cũ')).queryByRole('link')).not.toBeInTheDocument();
  });

  it('says why the old codes could not be read, and reads them again', async () => {
    answerProvenance(partnerProvenanceFixture);
    // The handler added last answers first, once.
    server.use(http.get('*/partners/:id/provenance', () => HttpResponse.error(), { once: true }));
    renderCard();

    const notice = await within(getValue('Mã cũ')).findByRole('alert');
    expect(notice).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    await userEvent.click(within(notice).getByRole('button', { name: 'Tải lại' }));

    expect(await findOldCodes()).toEqual(['DT00126', 'DT00131 (đã gộp vào đối tác này)']);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('PartnerInfoCard: the numbers of a person (QT-34)', () => {
  const revealed: unknown[] = [];

  /** `POST /partners/:id/reveal`, each call counted: it is a line of the log. */
  const answerReveal = () => {
    server.use(
      http.post('*/partners/:id/reveal', ({ params }) => {
        revealed.push(params.id);
        return HttpResponse.json(individualRevealedNumbersFixture);
      }),
    );
  };

  beforeEach(() => {
    revealed.length = 0;
    signInWith(fin03Cells(EPermissionAction.Update));
    answerReveal();
  });

  it('shows every number at the first "Hiện", and masks them all at "Ẩn"', async () => {
    renderCard(individualPartnerFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Hiện Số giấy tờ' }));
    await waitFor(() => expect(getValue('Số giấy tờ')).toHaveTextContent('001090012345'));
    expect(getValue('Mã số thuế')).toHaveTextContent('8012345678');
    expect(getValue('Số giấy tờ khác')).toHaveTextContent('079090014567');
    expect(screen.queryByRole('button', { name: /^Hiện/ })).not.toBeInTheDocument();
    expect(revealed).toEqual([individualPartnerFixture.id]);

    const hide = screen.getByRole('button', { name: 'Ẩn Số giấy tờ' });
    expect(hide).toHaveTextContent(/^Ẩn$/);
    expect(hide).toHaveFocus();
    await userEvent.click(hide);
    expect(getValue('Số giấy tờ')).toHaveTextContent('********2345');
    expect(getValue('Mã số thuế')).toHaveTextContent('******5678');
    expect(getValue('Số giấy tờ khác')).toHaveTextContent('********4567');
    expect(screen.getByRole('button', { name: 'Hiện Số giấy tờ' })).toHaveTextContent(/^Hiện$/);
    expect(revealed).toHaveLength(1);
  });

  it('asks again at each "Hiện": the numbers were kept nowhere', async () => {
    const { queryClient } = renderCard(individualPartnerFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Hiện Mã số thuế' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Ẩn Mã số thuế' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Hiện Mã số thuế' }));
    await screen.findByRole('button', { name: 'Ẩn Mã số thuế' });

    expect(revealed).toHaveLength(2);
    const cached = JSON.stringify(
      queryClient
        .getQueryCache()
        .getAll()
        .map(({ state }) => state.data),
    );
    expect(cached).not.toContain('001090012345');
  });

  it('masks the numbers again once the partner was saved: they may have changed', async () => {
    const SavedPartner = () => {
      const [partner, setPartner] = useState(individualPartnerFixture);
      return (
        <>
          <InfoCard partner={partner} />
          <button
            onClick={() => setPartner({ ...partner, updatedAt: '2027-01-12T03:05:00.000Z' })}
            type="button"
          >
            save
          </button>
        </>
      );
    };
    renderWithProviders(<SavedPartner />, { locale: 'vi' });
    await userEvent.click(await screen.findByRole('button', { name: 'Hiện Số giấy tờ' }));
    await screen.findByRole('button', { name: 'Ẩn Số giấy tờ' });

    await userEvent.click(screen.getByRole('button', { name: 'save' }));

    expect(getValue('Số giấy tờ')).toHaveTextContent('********2345');
    expect(screen.getByRole('button', { name: 'Hiện Số giấy tờ' })).toBeInTheDocument();
  });

  it('asks once while the numbers are on their way', async () => {
    server.use(
      http.post('*/partners/:id/reveal', async ({ params }) => {
        revealed.push(params.id);
        return delay('infinite');
      }),
    );
    renderCard(individualPartnerFixture);
    const show = await screen.findByRole('button', { name: 'Hiện Số giấy tờ' });

    await userEvent.click(show);
    await waitFor(() => expect(show).toHaveAttribute('aria-disabled', 'true'));
    expect(show).toHaveFocus();
    await userEvent.click(show);
    await userEvent.click(screen.getByRole('button', { name: 'Hiện Mã số thuế' }));

    await waitFor(() => expect(revealed).toHaveLength(1));
  });

  it.each([
    [
      'the connection is lost',
      () => HttpResponse.error(),
      'Không kết nối được tới máy chủ. Kiểm tra mạng rồi thử lại.',
    ],
    [
      'someone deleted the partner (MSG-CHUNG-10)',
      () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.RecordRemoved,
            mentions: [
              EAuditObjectType.Partner,
              'DT00130',
              '',
              'Trần Thị Bình',
              'ACCOUNTANT',
              '2027-01-12T03:05:00.000Z',
            ],
          },
          { status: 409 },
        ),
      'Đối tác DT00130 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    ],
  ])('says so in the corner when %s, the numbers still masked', async (_case, answer, text) => {
    server.use(http.post('*/partners/:id/reveal', answer));
    renderCard(individualPartnerFixture);

    await userEvent.click(await screen.findByRole('button', { name: 'Hiện Số giấy tờ' }));

    expect(await findToast(text)).toBeInTheDocument();
    expect(getValue('Số giấy tờ')).toHaveTextContent('********2345');
    expect(screen.getByRole('button', { name: 'Hiện Số giấy tờ' })).toBeInTheDocument();
  });

  it.each([
    ['who may only view', fin03Cells(), undefined],
    ['who may do anything else', fin03Cells(EPermissionAction.Create), undefined],
    [
      'whose working company is inactive',
      fin03Cells(EPermissionAction.Update),
      { ...hoanLongFixture, isActive: false },
    ],
    // The session of an administrator lists no write cell (FIN-03 §1).
    [
      'who administers a company',
      [composePermissionCode(EAuditModule.Fin01, EPermissionAction.Update)],
      undefined,
    ],
  ])('offers no "Hiện" to a user %s', async (_case, permissions, company) => {
    signInWith(permissions, company);
    const { queryClient } = renderCard(individualPartnerFixture);
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(getValue('Số giấy tờ')).toHaveTextContent('********2345');
    expect(within(getCard()).queryByRole('button')).not.toBeInTheDocument();
  });

  it('offers no "Hiện" for an organization, whose numbers are never masked', async () => {
    const { queryClient } = renderCard({ ...partnerFixture, kind: EPartnerKind.Organization });
    await waitFor(() => expect(queryClient.isFetching()).toBe(0));

    expect(getValue('Mã số thuế').textContent).toBe('0101234567');
    expect(within(getCard()).queryByRole('button')).not.toBeInTheDocument();
  });
});
