import { EAccountBalanceLeft, EAccountCatalogue, EApiErrorCode } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import { makeAccount, renderFin02App, server, stubModalDialogs } from '@/test-utils';

import { routes } from '../router';

import type { IAccountBalanceRefusal, ICreateAccountInput } from '@finny/shared';

const PARENT = makeAccount({ id: 'a-6427', code: '6427', name: 'Chi phí', parentId: null });
const ASKED =
  'Tài khoản 6427 đã có bút toán. Thêm tài khoản con 64271 thì 6427 không nhận bút toán mới; bút toán đã có vẫn giữ ở 6427. Vẫn thêm?';

const refuse = (code: EApiErrorCode, mentions: string[] = []) =>
  HttpResponse.json({ code, message: 'refused', mentions }, { status: 409 });

const renderChart = async () => {
  server.use(
    http.get('*/api/backend/accounts', () => HttpResponse.json([PARENT])),
    http.get('*/api/backend/accounts/:id', () => HttpResponse.json(PARENT)),
    http.get('*/api/backend/accounts/:id/history', () =>
      HttpResponse.json({ items: [], meta: { page: 1, limit: 50, total: 0, totalPages: 0 } }),
    ),
  );
  renderFin02App({ routes, route: '/catalogs/accounts' });
  await userEvent.click(await screen.findByRole('row', { name: /^6427(?!\d)/ }));
  return screen.findByRole('region', { name: 'Chi tiết tài khoản' });
};

const press = async (name: string, within_: HTMLElement) =>
  userEvent.click(within(within_).getByRole('button', { name }));

/** UC 4.2 against the books (US-12): what FIN-13 keeps of an account decides. */
describe('Hệ thống tài khoản, tài khoản đã có bút toán (FIN-02 UC 4.2)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  describe('a child under an account in use (4d, 4d1)', () => {
    /** The backend asks `questions` one by one, then saves. */
    const serveCreate = (...questions: (() => Response)[]) => {
      const sent: ICreateAccountInput[] = [];
      server.use(
        http.post('*/api/backend/accounts', async ({ request }) => {
          sent.push((await request.json()) as ICreateAccountInput);
          const question = questions[sent.length - 1];
          return (
            question?.() ??
            HttpResponse.json(makeAccount({ id: 'a-64271', code: '64271' }), { status: 201 })
          );
        }),
      );
      return sent;
    };
    const saveChild = async () => {
      const detail = await renderChart();
      await press('Thêm tài khoản con', detail);
      const form = await screen.findByRole('dialog', { name: 'Thêm tài khoản con của 6427' });
      const code = within(form).getByLabelText('Số hiệu tài khoản');
      await userEvent.clear(code);
      await userEvent.type(code, '64271');
      await userEvent.type(within(form).getByLabelText('Tên tài khoản'), 'Phí sàn');
      await press('Lưu', form);
      return form;
    };
    const askEntries = () => refuse(EApiErrorCode.AccountParentHasEntries, ['6427', '64271']);

    it('H01, H04 asks before it adds, then about the regulation, and sends both answers', async () => {
      const sent = serveCreate(askEntries, () => refuse(EApiErrorCode.AccountRegulationMissing));
      await saveChild();

      await press('Thêm', await screen.findByRole('dialog', { name: ASKED }));
      await press(
        'Vẫn lưu',
        await screen.findByRole('dialog', { name: 'Chưa có quy chế về tài khoản' }),
      );

      expect(await screen.findByText('Đã thêm tài khoản 64271')).toBeInTheDocument();
      expect(
        sent.map(({ acknowledgeParentEntries, acknowledgeMissingRegulation }) => [
          acknowledgeParentEntries,
          acknowledgeMissingRegulation,
        ]),
      ).toEqual([
        [undefined, undefined],
        [true, undefined],
        [true, true],
      ]);
    });

    it('E01 "Không" goes back to the form as it was filled, and nothing is sent again', async () => {
      const sent = serveCreate(askEntries);
      const form = await saveChild();

      await press('Không', await screen.findByRole('dialog', { name: ASKED }));

      await waitFor(() => expect(screen.queryByText(ASKED)).not.toBeInTheDocument());
      expect(within(form).getByLabelText('Số hiệu tài khoản')).toHaveValue('64271');
      expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
      expect(sent).toHaveLength(1);
    });

    it.each([
      [
        'H05',
        ['1121', 'VCB-HL'],
        'Tài khoản 1121 đang được dùng ở nguồn tiền VCB-HL nên chưa mở tài khoản con được. Hãy xóa nguồn tiền chưa có bút toán, rút đề nghị đang chờ, hoặc ngừng dùng nguồn tiền đã có bút toán trước',
      ],
      [
        'E11',
        ['1121', '2'],
        'Tài khoản 1121 đang được dùng ở 2 nguồn tiền nên chưa mở tài khoản con được. Hãy xóa, rút đề nghị hoặc ngừng dùng các nguồn tiền đó trước',
      ],
    ])('%s says which cash sources keep it from having a child', async (_case, mentions, text) => {
      serveCreate(() => refuse(EApiErrorCode.AccountParentUsedByCashSource, mentions));
      const form = await saveChild();

      expect(await within(form).findByText(text)).toBeInTheDocument();
      expect(screen.queryByText(ASKED)).not.toBeInTheDocument();
    });
  });

  it('H87 1c BA-Q-094 lists under the sentence what keeps the account in use', async () => {
    server.use(
      http.post('*/api/backend/accounts/:id/deactivate', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.AccountUsedByCatalogues,
            message: 'refused',
            mentions: ['6427'],
            details: [
              {
                code: EAccountCatalogue.SampleEntry,
                count: 1,
                entries: [{ code: 'NV005', name: 'Trả lương' }],
              },
              {
                code: EAccountCatalogue.CashSource,
                count: 2,
                entries: [{ code: 'VCB-HL', name: 'Vietcombank' }],
              },
            ],
          },
          { status: 409 },
        ),
      ),
    );
    await press('Ngừng dùng', await renderChart());
    const dialog = await screen.findByRole('dialog', { name: 'Ngừng dùng tài khoản 6427?' });
    await press('Ngừng dùng', dialog);

    expect(
      await within(dialog).findByText(
        'Tài khoản 6427 đang được dùng ở 1 nghiệp vụ mẫu, 2 nguồn tiền. Hãy đổi tài khoản hoặc ngừng dùng các mục đó trước',
      ),
    ).toBeInTheDocument();
    expect(
      within(dialog)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      'Nghiệp vụ mẫu NV005 Trả lương',
      'Nguồn tiền VCB-HL Vietcombank',
      '1 nguồn tiền của pháp nhân khác',
    ]);
  });

  describe('putting an account with a balance out of use (1a)', () => {
    const NEXT = 'nên chưa ngừng dùng được. Hãy chuyển số dư sang tài khoản khác trước';
    const refuseBalance = (over: Partial<IAccountBalanceRefusal>) =>
      server.use(
        http.post('*/api/backend/accounts/:id/deactivate', () =>
          HttpResponse.json(
            {
              code: EApiErrorCode.AccountHasBalance,
              message: 'refused',
              details: [
                {
                  code: EAccountBalanceLeft.Total,
                  accountId: 'a-6427',
                  accountCode: '6427',
                  companyName: 'Hoàn Long',
                  left: null,
                  ...over,
                },
              ],
            },
            { status: 409 },
          ),
        ),
      );
    const askToStop = async () => {
      await press('Ngừng dùng', await renderChart());
      const dialog = await screen.findByRole('dialog', { name: 'Ngừng dùng tài khoản 6427?' });
      await press('Ngừng dùng', dialog);
      return dialog;
    };
    const dollars = { code: 'USD', decimals: 2 };

    it.each([
      [
        'H10',
        { left: { amount: 12_500_000, partyName: null, currency: null } },
        `Tài khoản còn số dư 12.500.000 đ tại Hoàn Long ${NEXT}`,
      ],
      [
        'H10 a credit one',
        { left: { amount: -12_500_000, partyName: null, currency: null } },
        `Tài khoản còn số dư 12.500.000 đ tại Hoàn Long ${NEXT}`,
      ],
      [
        'E19',
        {
          code: EAccountBalanceLeft.Party,
          left: { amount: 5_000_000, partyName: 'An Phát', currency: null },
        },
        `Tài khoản 6427 còn số dư theo đối tượng công nợ tại Hoàn Long (An Phát dư Nợ 5.000.000 đ) ${NEXT}`,
      ],
      [
        'H09',
        {
          code: EAccountBalanceLeft.Currency,
          left: { amount: 1_000, partyName: null, currency: dollars },
        },
        `Tài khoản 6427 còn số dư nguyên tệ tại Hoàn Long (USD dư Nợ 1.000 USD) ${NEXT}`,
      ],
      [
        'H09 with cents, on the credit side',
        {
          code: EAccountBalanceLeft.Currency,
          left: { amount: -20.5, partyName: null, currency: dollars },
        },
        `Tài khoản 6427 còn số dư nguyên tệ tại Hoàn Long (USD dư Có 20,50 USD) ${NEXT}`,
      ],
    ])('%s says what is left, with a link to the ledger', async (_case, over, text) => {
      refuseBalance(over);
      const dialog = await askToStop();

      expect(await within(dialog).findByText(text)).toBeInTheDocument();
      expect(within(dialog).getByRole('link', { name: 'Xem sổ' })).toHaveAttribute(
        'href',
        '/ledger/general-ledger?account=a-6427',
      );
    });

    it.each([
      ['E22', {}, `Tài khoản còn số dư tại Hoàn Long ${NEXT}`],
      [
        'E22 of a party',
        { code: EAccountBalanceLeft.Party },
        `Tài khoản còn số dư tại Hoàn Long ${NEXT}`,
      ],
      [
        'E22 in a currency',
        { code: EAccountBalanceLeft.Currency },
        `Tài khoản 6427 còn số dư nguyên tệ tại Hoàn Long ${NEXT}`,
      ],
      [
        'E20',
        { code: EAccountBalanceLeft.OtherCompany, companyName: 'Mindra' },
        `Tài khoản 6427 còn số dư tại Mindra ${NEXT}`,
      ],
      [
        'E21',
        { code: EAccountBalanceLeft.HiddenCompany, companyName: null },
        `Tài khoản 6427 còn số dư ở một pháp nhân khác ${NEXT}`,
      ],
    ])('%s gives no amount and no link', async (_case, over, text) => {
      refuseBalance(over);
      const dialog = await askToStop();

      expect(await within(dialog).findByText(text)).toBeInTheDocument();
      expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
    });
  });
});
