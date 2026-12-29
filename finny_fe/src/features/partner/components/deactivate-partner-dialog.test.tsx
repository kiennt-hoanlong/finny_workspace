import { useState } from 'react';

import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  hoanLongFixture,
  partnerFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { DeactivatePartnerDialog } from './deactivate-partner-dialog';

import type { IPartnerCompanyBalance } from '@finny/shared';

const QUESTION = 'Ngừng dùng đối tác NCC0001?';
const PLAIN = 'Đối tác sẽ không chọn được trên chứng từ mới';

const payableAtHoanLong: IPartnerCompanyBalance = {
  company: { id: hoanLongFixture.id, code: hoanLongFixture.code, name: 'Hoàn Long' },
  hasBalance: true,
  receivable: 0,
  payable: 44_000_000,
  unpostedVoucherCount: 0,
};

/** What `GET /partners/:id/balances` answers, from now on. */
const answerBalances = (balances: IPartnerCompanyBalance[]): void =>
  server.use(http.get('*/partners/pt-1/balances', () => HttpResponse.json(balances)));

const openDialog = () => {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  const { unmount } = renderWithProviders(
    <DeactivatePartnerDialog
      error={null}
      isPending={false}
      onCancel={onCancel}
      onConfirm={onConfirm}
      partner={partnerFixture}
    />,
    { locale: 'vi' },
  );
  return { onConfirm, onCancel, unmount };
};

/** The question as a page opens it, closes it and opens it again: one cache for both times. */
const ReopenedDialog = () => {
  const [isOpen, setIsOpen] = useState(true);
  return isOpen ? (
    <DeactivatePartnerDialog
      error={null}
      isPending={false}
      onCancel={() => setIsOpen(false)}
      onConfirm={vi.fn()}
      partner={partnerFixture}
    />
  ) : (
    <button onClick={() => setIsOpen(true)} type="button">
      Mở lại
    </button>
  );
};

const getButtonNames = (dialog: HTMLElement): (string | null)[] =>
  within(dialog)
    .getAllByRole('button')
    .map((button) => button.textContent);

beforeAll(stubModalDialogs);

describe('DeactivatePartnerDialog (UC 4.8)', () => {
  it('asks the plain question when the partner has nothing open', async () => {
    const { onConfirm } = openDialog();

    const dialog = await screen.findByRole('dialog', { name: QUESTION, description: PLAIN });
    expect(getButtonNames(dialog)).toEqual(['Không', 'Ngừng dùng']);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Ngừng dùng' }));

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('warns of a balance left, and lets the user go on (1a)', async () => {
    answerBalances([payableAtHoanLong]);
    const { onConfirm, onCancel } = openDialog();

    const dialog = await screen.findByRole('dialog', {
      name: QUESTION,
      description:
        'Đối tác còn số dư công nợ tại Hoàn Long: phải trả 44.000.000 đ. ' +
        'Đối tác Ngừng dùng không chọn được trên chứng từ mới. Hãy kiểm tra trước khi ngừng dùng',
    });
    expect(getButtonNames(dialog)).toEqual(['Không', 'Vẫn ngừng dùng']);
    expect(dialog).not.toHaveTextContent(PLAIN);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Không' }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn ngừng dùng' }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it('reads what is open again each time it opens, and never asks by the answer before', async () => {
    renderWithProviders(<ReopenedDialog />, { locale: 'vi' });
    const plain = await screen.findByRole('dialog', { name: QUESTION, description: PLAIN });
    await userEvent.click(within(plain).getByRole('button', { name: 'Không' }));
    const { promise: answered, resolve: answer } = Promise.withResolvers<null>();
    server.use(
      http.get('*/partners/pt-1/balances', async () => {
        await answered;
        return HttpResponse.json([payableAtHoanLong]);
      }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Mở lại' }));

    expect(getButtonNames(screen.getByRole('dialog', { name: QUESTION }))).toEqual(['Không']);
    answer(null);
    expect(await screen.findByRole('button', { name: 'Vẫn ngừng dùng' })).toBeInTheDocument();
  });

  // MSG-CHUNG-33. A read that ran out of time changed nothing: it does not say otherwise.
  it.each([
    [
      'the code to look an unexpected failure up by',
      { status: 500, body: { requestId: 'req-9' } },
      'Hệ thống gặp lỗi, mã tra cứu req-9. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    ],
    [
      'only that it failed when it took too long',
      { status: 504, body: { code: 'INTERNAL_ERROR' } },
      'Đã có lỗi xảy ra. Vui lòng thử lại.',
    ],
  ])('says %s', async (_case, { status, body }, sentence) => {
    server.use(http.get('*/partners/pt-1/balances', () => HttpResponse.json(body, { status })));
    openDialog();

    const waiting = screen.getByRole('dialog', { name: QUESTION });

    expect(await within(waiting).findByRole('alert')).toHaveTextContent(sentence);
    expect(getButtonNames(waiting)).toEqual(['Tải lại', 'Không']);
  });

  it('offers nothing to confirm until what is open is read, and reads it again when that failed', async () => {
    server.use(
      http.get('*/partners/pt-1/balances', () => HttpResponse.json({}, { status: 403 }), {
        once: true,
      }),
    );
    const { onCancel } = openDialog();
    const waiting = screen.getByRole('dialog', { name: QUESTION });
    expect(getButtonNames(waiting)).toEqual(['Không']);

    await userEvent.click(await within(waiting).findByRole('button', { name: 'Tải lại' }));

    expect(await screen.findByRole('dialog', { name: QUESTION, description: PLAIN })).toBeVisible();
    expect(onCancel).not.toHaveBeenCalled();
  });
});
