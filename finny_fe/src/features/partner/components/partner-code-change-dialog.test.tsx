import { EApiErrorCode, PARTNER_CODE_MAX_LENGTH } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  partnerCodeChangeFixture,
  partnerCodeChangeFullPreviewFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { PartnerCodeChangeDialog } from './partner-code-change-dialog';

const FIRST_SENTENCE = 'Mã mới chỉ có hiệu lực khi duyệt xong.';

/** Design 4.10 step 1: the dialog for DT00126, whose request the default handlers accept. */
const renderDialog = () => {
  const onSent = vi.fn();
  const onDismiss = vi.fn();
  const bodies: unknown[] = [];
  server.events.on('request:start', ({ request }) => {
    if (request.method !== 'POST') return;
    void request
      .clone()
      .json()
      .then((body) => bodies.push({ url: new URL(request.url).pathname, body }));
  });
  renderWithProviders(
    <PartnerCodeChangeDialog
      onDismiss={onDismiss}
      onSent={onSent}
      partner={{ id: 'pt-126', code: 'DT00126' }}
    />,
    { locale: 'vi' },
  );
  return { onSent, onDismiss, bodies };
};

const answerSendWith = (code: EApiErrorCode, status = 409): void => {
  server.use(
    http.post('*/partners/:id/code-changes', () => HttpResponse.json({ code }, { status })),
  );
};

const fill = async (newCode: string, reason: string) => {
  if (newCode) await userEvent.type(screen.getByLabelText('Mã mới'), newCode);
  if (reason) await userEvent.type(screen.getByLabelText('Lý do'), reason);
};

const send = async () => userEvent.click(screen.getByRole('button', { name: 'Gửi duyệt' }));

beforeAll(stubModalDialogs);

afterEach(() => {
  server.events.removeAllListeners();
});

describe('PartnerCodeChangeDialog', () => {
  it('shows the current code locked and says who approves, as design 4.10 writes it', async () => {
    renderDialog();

    const dialog = screen.getByRole('dialog', { name: 'Đổi mã đối tác' });
    expect(dialog).toHaveAccessibleDescription(FIRST_SENTENCE);
    await waitFor(() =>
      expect(dialog).toHaveAccessibleDescription(
        `${FIRST_SENTENCE} Bạn giữ vai trò Kế toán trưởng ở Hoàn Long nên chỉ cần Tổng giám đốc duyệt.`,
      ),
    );
    expect(screen.getByLabelText('Mã hiện tại')).toHaveValue('DT00126');
    expect(screen.getByLabelText('Mã hiện tại')).toBeDisabled();
    expect(screen.getByLabelText('Mã mới')).toBeRequired();
    expect(screen.getByLabelText('Lý do')).toHaveAttribute('placeholder', 'Nêu lý do đổi mã');
  });

  it('names both approvers for a sender who holds neither role', async () => {
    server.use(
      http.get('*/partner-code-changes/preview', () =>
        HttpResponse.json(partnerCodeChangeFullPreviewFixture),
      ),
    );
    renderDialog();

    await waitFor(() =>
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
        `${FIRST_SENTENCE} Kế toán trưởng rồi Tổng giám đốc của Hoàn Long lần lượt duyệt.`,
      ),
    );
  });

  it('sends the code as partners carry it, and hands the request over', async () => {
    const { onSent, bodies } = renderDialog();

    await fill(' dt00200 ', '  Thống nhất mã với hợp đồng khung năm 2027 ');
    await send();

    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
    expect(onSent.mock.calls[0]?.[0]).toEqual(partnerCodeChangeFixture);
    expect(bodies).toEqual([
      {
        url: '/api/backend/partners/pt-126/code-changes',
        body: { newCode: 'DT00200', reason: 'Thống nhất mã với hợp đồng khung năm 2027' },
      },
    ]);
  });

  it('asks for the reason, in the words of UC 4.10 3b', async () => {
    const { onSent, bodies } = renderDialog();

    await fill('DT00200', '');
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa nhập lý do đổi mã. Hãy nhập lý do',
    );
    expect(screen.getByLabelText('Lý do')).toBeInvalid();
    expect(bodies).toEqual([]);
    expect(onSent).not.toHaveBeenCalled();
  });

  it.each([
    ['is the current one', 'dt00126', 'Mã mới phải khác mã hiện tại'],
    [
      'is longer than a code may be',
      `DT${'0'.repeat(PARTNER_CODE_MAX_LENGTH - 1)}`,
      `Mã đối tác dài quá ${PARTNER_CODE_MAX_LENGTH} ký tự. Hãy nhập mã ngắn hơn`,
    ],
    [
      'has a character no code may have',
      'DT 200',
      'Mã chỉ gồm chữ không dấu, chữ số và các dấu . _ -, bắt đầu bằng chữ hoặc số',
    ],
  ])('does not send a new code that %s', async (_case, newCode, message) => {
    const { bodies } = renderDialog();

    await fill(newCode, 'Thống nhất mã');
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Mã mới')).toBeInvalid();
    expect(bodies).toEqual([]);
  });

  it('tells at the code box that the code is taken (UC 4.10 3a), and keeps what was typed', async () => {
    answerSendWith(EApiErrorCode.PartnerCodeTaken);
    const { onSent } = renderDialog();

    await fill('DT00125', 'Thống nhất mã');
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mã đối tác đã được dùng. Hãy nhập mã khác',
    );
    expect(screen.getByLabelText('Mã mới')).toBeInvalid();
    expect(screen.getByLabelText('Mã mới')).toHaveFocus();
    expect(screen.getByLabelText('Mã mới')).toHaveValue('DT00125');
    expect(screen.getByLabelText('Lý do')).toHaveValue('Thống nhất mã');
    expect(onSent).not.toHaveBeenCalled();
  });

  it.each([
    [
      'the partner already has a request waiting',
      EApiErrorCode.PartnerCodeChangePending,
      'Đối tác đang có một yêu cầu đổi mã chờ duyệt',
    ],
    [
      'the partner was merged meanwhile',
      EApiErrorCode.PartnerMerged,
      'Đối tác này đã gộp vào đối tác khác nên không đổi mã được',
    ],
    [
      'the working company is inactive',
      EApiErrorCode.CompanyInactive,
      'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
  ])('says why nothing was sent when %s', async (_case, code, message) => {
    answerSendWith(code);
    renderDialog();

    await fill('DT00200', 'Thống nhất mã');
    await send();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa gửi được yêu cầu');
    expect(alert).toHaveTextContent(message);
    expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toBeEnabled();
  });

  it('sends nothing on "Hủy" and on Escape', async () => {
    const { onDismiss, bodies } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(bodies).toEqual([]);
  });
});
