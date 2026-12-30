import { useState } from 'react';

import { EApiErrorCode, ECashFlowClassification } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  cashFlowIndicatorFixtures,
  cashFlowLineDetailFixture,
  cashFlowRefusalFixtures,
  findToast,
  renderWithProviders,
  server,
  signInWith,
  splitCashFlowLineDetailFixture,
  stubModalDialogs,
  supplierCashFlowLineFixture,
  unclassifiedCashFlowLineDetailFixture,
} from '@/test-utils';

import { EditIndicatorDialog } from './edit-indicator-dialog';

import type { ICashFlowLineDetail } from '@finny/shared';

stubModalDialogs();

const LINE_URL = '*/cash-flow-lines/:id';
const SPLIT_URL = '*/cash-flow-lines/:id/split';

const TITLE = 'Sửa chỉ tiêu lưu chuyển tiền';
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const NOT_CHOSEN = 'Chưa chọn Chỉ tiêu mới. Hãy chọn Chỉ tiêu mới';
const NOT_POSITIVE = 'Số tiền mỗi phần phải lớn hơn 0. Hãy sửa số tiền các phần';

const OTHER_PAID = '07 Tiền chi khác cho hoạt động kinh doanh';
const SUPPLIER_PAID = '02 Tiền chi trả cho người cung cấp';
const LOAN_REPAID = '34 Tiền trả nợ gốc vay';

const onForbidden = vi.fn();

/** The box of BT-2027-00016 (20.000.000 on 02), as its row of "Dòng tiền" opens it. */
const Harness = () => {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <main>
      <button onClick={() => setIsOpen(true)} type="button">
        open
      </button>
      <EditIndicatorDialog
        lineId={isOpen ? supplierCashFlowLineFixture.id : null}
        onClose={() => setIsOpen(false)}
        onForbidden={onForbidden}
      />
    </main>
  );
};

const openBox = async (detail: ICashFlowLineDetail = cashFlowLineDetailFixture): Promise<void> => {
  server.use(http.get(LINE_URL, () => HttpResponse.json(detail)));
  renderWithProviders(<Harness />, { locale: 'vi' });
  await screen.findByRole('textbox', { name: 'Lý do' });
};

const press = async (name: string): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name }));

const indicatorBox = (name = 'Chỉ tiêu mới') => screen.getByRole('combobox', { name });
const amountBox = (part: number) =>
  screen.getByRole('textbox', { name: `Số tiền của phần ${part}` });

const choose = async (option: string, name?: string): Promise<void> => {
  await userEvent.click(indicatorBox(name));
  await userEvent.click(await screen.findByRole('option', { name: option }));
};

const retype = async (part: number, amount: string): Promise<void> => {
  await userEvent.clear(amountBox(part));
  await userEvent.type(amountBox(part), amount);
};

/** What route 6.2 (PATCH) or 6.3 (POST) was sent. */
const listenTo = (method: 'patch' | 'post', url: string): unknown[] => {
  const sent: unknown[] = [];
  server.use(
    http[method](url, async ({ request }) => {
      sent.push(await request.json());
      return HttpResponse.json(method === 'post' ? [] : supplierCashFlowLineFixture);
    }),
  );
  return sent;
};

const expectClosed = (): void => expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

describe('EditIndicatorDialog', () => {
  beforeEach(() => {
    onForbidden.mockClear();
    signInWith([]);
  });

  it('asks for the new indicator under its box and sends nothing (4e)', async () => {
    const sent = listenTo('patch', LINE_URL);
    await openBox();
    expect(indicatorBox()).toHaveTextContent('Chọn chỉ tiêu');

    await press('Lưu');

    await waitFor(() => expect(indicatorBox()).toHaveAccessibleDescription(NOT_CHOSEN));
    expect(indicatorBox()).toBeInvalid();
    expect(sent).toEqual([]);
  });

  it('closes, and says so, once the change is saved (bước 4)', async () => {
    const sent = listenTo('patch', LINE_URL);
    await openBox();

    await choose(OTHER_PAID);
    await userEvent.type(screen.getByRole('textbox', { name: 'Lý do' }), 'Chi khác');
    await press('Lưu');

    await findToast('Đã sửa chỉ tiêu lưu chuyển tiền');
    expectClosed();
    expect(sent).toEqual([
      {
        classification: ECashFlowClassification.Classified,
        indicatorId: cashFlowIndicatorFixtures.otherPaid.id,
        version: 1,
        reason: 'Chi khác',
      },
    ]);
  });

  it.each([
    ['"Hủy"', async () => press('Hủy')],
    ['Esc', async () => userEvent.keyboard('{Escape}')],
  ])('closes at once on %s while nothing was typed (bước 4)', async (_way, leave) => {
    await openBox();

    await leave();

    expectClosed();
  });

  it.each([
    ['an indicator chosen', '"Hủy"', async () => choose(OTHER_PAID), async () => press('Hủy')],
    [
      'a reason typed',
      'Esc',
      async () => userEvent.type(screen.getByRole('textbox', { name: 'Lý do' }), 'Chi khác'),
      async () => userEvent.keyboard('{Escape}'),
    ],
  ])('with %s, asks before it closes on %s (MSG-CHUNG-37)', async (_typed, _way, type, leave) => {
    await openBox();
    await type();

    await leave();
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: LEAVE })).getByRole('button', {
        name: 'Ở lại',
      }),
    );
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();

    await leave();
    await press('Vẫn rời đi');
    expectClosed();
  });

  it('stays while it saves: neither "Hủy" nor Esc closes it', async () => {
    const answer = Promise.withResolvers<undefined>();
    await openBox();
    server.use(
      http.patch(LINE_URL, async () => {
        await answer.promise;
        return HttpResponse.json(supplierCashFlowLineFixture);
      }),
    );
    await choose(OTHER_PAID);

    await press('Lưu');
    expect(await screen.findByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();

    answer.resolve(undefined);
    await findToast('Đã sửa chỉ tiêu lưu chuyển tiền');
    expectClosed();
  });

  it.each([
    [
      'no answer (MSG-CHUNG-34)',
      () => HttpResponse.error(),
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    ],
    [
      'a save that failed half-way (MSG-CHUNG-36)',
      () => HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }),
      'Sửa chỉ tiêu không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
    ],
    [
      'a company no longer active (3d, MSG-CHUNG-08)',
      () => HttpResponse.json({ code: EApiErrorCode.CompanyInactive }, { status: 403 }),
      'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
    [
      'a period locked meanwhile (3a)',
      () => {
        const { body, status } = cashFlowRefusalFixtures.periodLocked;
        return HttpResponse.json(body, { status });
      },
      'Kỳ 01/2027 đã khóa nên không sửa được chỉ tiêu. Hãy nhờ Kế toán trưởng mở lại kỳ rồi sửa',
    ],
    [
      'a line gone meanwhile',
      () => {
        const { body, status } = cashFlowRefusalFixtures.lineNotFound;
        return HttpResponse.json(body, { status });
      },
      'Dòng tiền này không còn, bút toán vừa được sửa. Hãy tải lại trang để xem bản mới nhất',
    ],
  ])('tells %s over the fields and keeps what was typed', async (_case, answer, sentence) => {
    await openBox();
    server.use(http.patch(LINE_URL, answer));
    await choose(OTHER_PAID);

    await press('Lưu');

    const box = screen.getByRole('dialog', { name: TITLE });
    expect(await within(box).findByRole('alert')).toHaveTextContent(sentence);
    expect(indicatorBox()).toHaveTextContent(OTHER_PAID);
    expect(screen.queryByText('Đã sửa chỉ tiêu lưu chuyển tiền')).not.toBeInTheDocument();
  });

  it('never writes over a change made by someone else, however often it is sent (4c)', async () => {
    await openBox();
    const sent: unknown[] = [];
    const { body, status } = cashFlowRefusalFixtures.lineStale;
    const { assetSold } = cashFlowIndicatorFixtures;
    server.use(
      http.get(LINE_URL, () =>
        HttpResponse.json({ ...cashFlowLineDetailFixture, version: 2, indicator: assetSold }),
      ),
      http.patch(LINE_URL, async ({ request }) => {
        sent.push(await request.json());
        return HttpResponse.json(body, { status });
      }),
    );
    await choose(OTHER_PAID);

    await press('Lưu');
    // The line is read again, and the box shows what it has now.
    await waitFor(() =>
      expect(screen.getByRole('status', { name: 'Chỉ tiêu đang gắn' })).toHaveTextContent(
        '22 Tiền thu từ thanh lý, nhượng bán TSCĐ',
      ),
    );
    expect(indicatorBox()).toHaveTextContent(OTHER_PAID);

    await press('Lưu');
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent).toEqual([
      expect.objectContaining({ version: 1 }),
      expect.objectContaining({ version: 1 }),
    ]);
  });

  it('reads the line afresh each time it opens, and fills the form from that', async () => {
    await openBox();
    await press('Hủy');
    const answer = Promise.withResolvers<undefined>();
    server.use(
      http.get(LINE_URL, async () => {
        await answer.promise;
        return HttpResponse.json(splitCashFlowLineDetailFixture);
      }),
    );

    await press('open');
    // Someone else has split the line meanwhile: the line as it was is not shown.
    expect(screen.getByRole('dialog', { name: TITLE })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Lý do' })).not.toBeInTheDocument();

    answer.resolve(undefined);
    expect(await screen.findByRole('textbox', { name: 'Số tiền của phần 2' })).toHaveValue(
      '8.000.000',
    );
  });

  it('says why the line could not be read, and reads it again on "Tải lại"', async () => {
    server.use(http.get(LINE_URL, () => HttpResponse.error()));
    renderWithProviders(<Harness />, { locale: 'vi' });
    expect(
      await screen.findByText('Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại'),
    ).toBeInTheDocument();

    server.use(http.get(LINE_URL, () => HttpResponse.json(cashFlowLineDetailFixture)));
    await press('Tải lại');

    expect(await screen.findByRole('textbox', { name: 'Lý do' })).toBeInTheDocument();
  });

  describe('"Chia thành nhiều chỉ tiêu" (bước 3)', () => {
    it('goes on from the indicator the line has, with one more part to fill in', async () => {
      await openBox();

      await press('Chia thành nhiều chỉ tiêu');

      expect(indicatorBox('Chỉ tiêu của phần 1')).toHaveTextContent(SUPPLIER_PAID);
      expect(amountBox(1)).toHaveValue('20.000.000');
      expect(indicatorBox('Chỉ tiêu của phần 2')).toHaveTextContent('Chọn chỉ tiêu');
      expect(amountBox(2)).toHaveValue('');
      // Nothing was typed or chosen yet.
      await press('Hủy');
      expectClosed();
    });

    it('goes on from the indicator just chosen', async () => {
      await openBox();
      await choose(OTHER_PAID);

      await press('Chia thành nhiều chỉ tiêu');

      expect(indicatorBox('Chỉ tiêu của phần 1')).toHaveTextContent(OTHER_PAID);
    });

    it('is back to one indicator, still to be chosen, with one part left', async () => {
      const sent = listenTo('patch', LINE_URL);
      await openBox();
      await press('Chia thành nhiều chỉ tiêu');
      await retype(1, '12000000');

      await press('Xóa phần 2');

      expect(indicatorBox()).toHaveTextContent('Chọn chỉ tiêu');
      expect(screen.getByRole('textbox', { name: 'Số tiền' })).toHaveValue('20.000.000');
      await waitFor(() => expect(indicatorBox()).toHaveFocus());

      await choose(OTHER_PAID);
      await press('Lưu');
      await findToast('Đã sửa chỉ tiêu lưu chuyển tiền');
      expect(sent).toHaveLength(1);
    });

    it('asks each part for its indicator and an amount above 0 (4d, 4e)', async () => {
      const sent = listenTo('post', SPLIT_URL);
      await openBox();
      await press('Chia thành nhiều chỉ tiêu');

      await press('Lưu');
      const second = 'Chỉ tiêu của phần 2';
      await waitFor(() => expect(indicatorBox(second)).toHaveAccessibleDescription(NOT_CHOSEN));

      await choose(LOAN_REPAID, second);
      expect(await screen.findByText(NOT_POSITIVE)).toBeInTheDocument();
      expect(amountBox(1)).toBeValid();
      expect(amountBox(2)).toBeInvalid();

      await retype(2, '8000000');
      expect(screen.queryByText(NOT_POSITIVE)).not.toBeInTheDocument();
      expect(
        screen.getByText(
          'Tổng các phần là 28.000.000 đ, khác số tiền dòng tiền 20.000.000 đ. Hãy sửa số tiền các phần',
        ),
      ).toBeInTheDocument();

      await retype(1, '12000000');
      expect(screen.queryByText(/^Tổng các phần là/)).not.toBeInTheDocument();
      expect(sent).toEqual([]);
      await press('Lưu');
      await findToast('Đã sửa chỉ tiêu lưu chuyển tiền');
      expect(sent).toHaveLength(1);
    });

    it('leaves the problem of the part taken out behind', async () => {
      await openBox(unclassifiedCashFlowLineDetailFixture);
      await press('Chia thành nhiều chỉ tiêu');
      await retype(1, '3000000');
      await choose(LOAN_REPAID, 'Chỉ tiêu của phần 2');
      await userEvent.type(amountBox(2), '2000000');
      await press('Lưu');
      await waitFor(() =>
        expect(indicatorBox('Chỉ tiêu của phần 1')).toHaveAccessibleDescription(NOT_CHOSEN),
      );

      await press('Xóa phần 1');

      expect(indicatorBox()).toHaveTextContent(LOAN_REPAID);
      expect(indicatorBox()).toBeValid();
      expect(screen.queryByText(NOT_CHOSEN)).not.toBeInTheDocument();
    });

    it('tells the last refusal only, of the line whole or of its parts', async () => {
      const { entryIsReversal } = cashFlowRefusalFixtures;
      const answer = Promise.withResolvers<undefined>();
      let saves = 0;
      await openBox();
      server.use(
        http.patch(LINE_URL, async () => {
          saves += 1;
          if (saves === 2) await answer.promise;
          return HttpResponse.json(entryIsReversal.body, { status: entryIsReversal.status });
        }),
        http.post(SPLIT_URL, () =>
          HttpResponse.json({ code: EApiErrorCode.Internal }, { status: 500 }),
        ),
      );
      const box = within(screen.getByRole('dialog', { name: TITLE }));
      await choose(OTHER_PAID);
      await press('Lưu');
      expect(await box.findByRole('alert')).toHaveTextContent(/bút toán đảo/);

      await press('Chia thành nhiều chỉ tiêu');
      await retype(1, '12000000');
      await choose(LOAN_REPAID, 'Chỉ tiêu của phần 2');
      await userEvent.type(amountBox(2), '8000000');
      await press('Lưu');
      await waitFor(() => expect(box.getByRole('alert')).toHaveTextContent(/không thành công/));
      expect(box.queryByText(/bút toán đảo/)).not.toBeInTheDocument();

      await press('Xóa phần 2');
      await press('Lưu');
      expect(await screen.findByRole('button', { name: 'Đang lưu…' })).toBeInTheDocument();
      expect(box.queryByRole('alert')).not.toBeInTheDocument();
      answer.resolve(undefined);
      expect(await box.findByRole('alert')).toHaveTextContent(/bút toán đảo/);
    });

    it('names the total line among the indicators of the parts (4b)', async () => {
      const { body, status } = cashFlowRefusalFixtures.indicatorIsTotal;
      server.use(http.post(SPLIT_URL, () => HttpResponse.json(body, { status })));
      await openBox();
      await press('Chia thành nhiều chỉ tiêu');
      await retype(1, '12000000');
      await choose(LOAN_REPAID, 'Chỉ tiêu của phần 2');
      await userEvent.type(amountBox(2), '8000000');

      await press('Lưu');

      const box = within(screen.getByRole('dialog', { name: TITLE }));
      expect(await box.findByRole('alert')).toHaveTextContent(
        'Chỉ tiêu 20 là dòng tổng. Hãy chọn chỉ tiêu chi tiết',
      );
    });

    it('tells both problems of the amounts at once', async () => {
      await openBox();
      await press('Chia thành nhiều chỉ tiêu');
      await retype(1, '12000000');
      await choose(LOAN_REPAID, 'Chỉ tiêu của phần 2');
      await userEvent.type(amountBox(2), '0');
      // Still being typed: nothing is wrong until "Lưu".
      expect(screen.queryByText(/Hãy sửa số tiền các phần$/)).not.toBeInTheDocument();

      await press('Lưu');

      expect(await screen.findByText(NOT_POSITIVE)).toBeInTheDocument();
      expect(
        screen.getByText(
          'Tổng các phần là 12.000.000 đ, khác số tiền dòng tiền 20.000.000 đ. Hãy sửa số tiền các phần',
        ),
      ).toBeInTheDocument();
    });

    it('opens a line split before with its parts, and joins them again (6.3)', async () => {
      const sent = listenTo('post', SPLIT_URL);
      await openBox(splitCashFlowLineDetailFixture);
      expect(indicatorBox('Chỉ tiêu của phần 1')).toHaveTextContent(SUPPLIER_PAID);
      expect(amountBox(2)).toHaveValue('8.000.000');

      await press('Xóa phần 1');
      expect(indicatorBox()).toHaveTextContent(LOAN_REPAID);
      await press('Lưu');

      await findToast('Đã sửa chỉ tiêu lưu chuyển tiền');
      expect(sent).toEqual([
        {
          current: [
            { id: 'cfl-2027-00016-1', version: 1 },
            { id: 'cfl-2027-00016-2', version: 1 },
          ],
          parts: [
            {
              classification: ECashFlowClassification.Classified,
              indicatorId: cashFlowIndicatorFixtures.loanRepaid.id,
              amount: 20_000_000,
            },
          ],
          reason: null,
        },
      ]);
    });

    it('keeps each problem with its part when a part above goes', async () => {
      await openBox(splitCashFlowLineDetailFixture);
      await press('Thêm phần');
      await userEvent.type(amountBox(3), '1000000');
      await press('Lưu');
      await waitFor(() =>
        expect(indicatorBox('Chỉ tiêu của phần 3')).toHaveAccessibleDescription(NOT_CHOSEN),
      );

      await press('Xóa phần 1');

      const second = 'Chỉ tiêu của phần 2';
      await waitFor(() => expect(indicatorBox(second)).toHaveAccessibleDescription(NOT_CHOSEN));
      expect(indicatorBox('Chỉ tiêu của phần 1')).toHaveTextContent(LOAN_REPAID);
      expect(indicatorBox('Chỉ tiêu của phần 1')).toBeValid();
      expect(indicatorBox('Chỉ tiêu của phần 1')).toHaveFocus();
    });
  });
});
