import {
  EApiErrorCode,
  EAuditObjectType,
  ECompanyRole,
  PARTNER_CODE_MAX_LENGTH,
} from '@finny/shared';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  partnerCodeChangeFixture,
  partnerCodeChangeFullPreviewFixture,
  refuseLate,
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

const answerSendWith = (code: EApiErrorCode, mentions: string[] = []): void => {
  server.use(
    http.post('*/partners/:id/code-changes', () =>
      HttpResponse.json({ code, mentions }, { status: 409 }),
    ),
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

  it.each([
    ['the reason', 'Lý do', 'DT00200', '', 'Chưa nhập Lý do. Hãy nhập Lý do'],
    ['the new code', 'Mã mới', '', 'Thống nhất mã', 'Chưa nhập Mã mới. Hãy nhập Mã mới'],
  ])('asks for %s, in the words of UC 4.10 3b', async (_case, label, newCode, reason, message) => {
    const { onSent, bodies } = renderDialog();

    await fill(newCode, reason);
    await send();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText(label)).toBeInvalid();
    expect(bodies).toEqual([]);
    expect(onSent).not.toHaveBeenCalled();
  });

  it.each([
    ['is the current one', 'dt00126', 'Mã mới phải khác mã hiện tại'],
    [
      'has a character no code may have',
      'DT 200',
      'Mã đối tác chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
    ],
  ])('does not send a new code that %s', async (_case, newCode, message) => {
    const { bodies } = renderDialog();

    await fill(newCode, 'Thống nhất mã');
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByLabelText('Mã mới')).toBeInvalid();
    expect(bodies).toEqual([]);
  });

  it('cuts a new code pasted too long, and says so (UC 4.10 3a)', async () => {
    renderDialog();
    const longest = `DT${'0'.repeat(PARTNER_CODE_MAX_LENGTH - 2)}`;

    await userEvent.click(screen.getByLabelText('Mã mới'));
    await userEvent.paste(`${longest}7`);

    expect(screen.getByLabelText('Mã mới')).toHaveValue(longest);
    expect(
      await screen.findByText('Mã mới tối đa 30 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('tells at the code box that the code is taken (UC 4.10 3a), and keeps what was typed', async () => {
    answerSendWith(EApiErrorCode.PartnerCodeTaken, ['DT00125']);
    const { onSent } = renderDialog();

    await fill('DT00125', 'Thống nhất mã');
    await send();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Mã đối tác DT00125 đã có. Hãy nhập mã đối tác khác',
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
      [],
      'Đối tác DT00126 đang có yêu cầu đổi mã chờ duyệt nên chưa gửi yêu cầu mới được. ' +
        'Hãy chờ kết quả hoặc rút yêu cầu đó',
    ],
    [
      'the partner was merged meanwhile',
      EApiErrorCode.PartnerMerged,
      ['DT00126', 'DT00125'],
      'Đối tác DT00126 đang ở trạng thái Đã gộp nên không đổi mã được. ' +
        'Hãy làm việc này ở đối tác giữ lại DT00125',
    ],
    [
      'someone deleted the partner meanwhile',
      EApiErrorCode.RecordRemoved,
      [
        EAuditObjectType.Partner,
        'DT00126',
        '',
        'Trần Thị Bình',
        ECompanyRole.Accountant,
        '2027-01-12T03:05:00.000Z',
      ],
      'Đối tác DT00126 đã được Trần Thị Bình, Kế toán, xóa lúc 10:05 12/01/2027. Hãy tải lại trang',
    ],
    [
      'the working company is inactive',
      EApiErrorCode.CompanyInactive,
      [],
      'Hoàn Long đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
    ],
  ])('says why nothing was sent when %s', async (_case, code, mentions, message) => {
    answerSendWith(code, mentions);
    renderDialog();

    await fill('DT00200', 'Thống nhất mã');
    await send();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Chưa gửi được yêu cầu');
    // The session names the company: here nothing waits for it to be read, as the app does.
    await waitFor(() => expect(alert).toHaveTextContent(message));
    expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toBeEnabled();
  });

  it('drops why nothing was sent once the form refuses what was typed (MSG-CHUNG-14)', async () => {
    answerSendWith(EApiErrorCode.PartnerCodeChangePending);
    renderDialog();
    await fill('DT00200', 'Thống nhất mã');
    await send();
    expect(await screen.findByText('Chưa gửi được yêu cầu')).toBeInTheDocument();

    await userEvent.clear(screen.getByLabelText('Lý do'));
    await send();

    expect(await screen.findByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(screen.queryByText('Chưa gửi được yêu cầu')).not.toBeInTheDocument();
  });

  it('gives the focus back to "Gửi duyệt" once the request is refused', async () => {
    server.use(http.post('*/partners/:id/code-changes', refuseLate));
    renderDialog();
    await fill('DT00200', 'Thống nhất mã');
    await send();

    expect(await screen.findByText('Chưa gửi được yêu cầu')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Gửi duyệt' })).toHaveFocus());
  });

  it('sends nothing on "Hủy" and on Escape', async () => {
    const { onDismiss, bodies } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(bodies).toEqual([]);
  });

  it('asks before it drops what was typed (MSG-CHUNG-37)', async () => {
    const { onDismiss, bodies } = renderDialog();
    await fill('DT00200', '');

    await userEvent.keyboard('{Escape}');
    const question = await screen.findByRole('dialog', {
      name: 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?',
    });
    await userEvent.click(within(question).getByRole('button', { name: 'Ở lại' }));
    expect(screen.getByLabelText('Mã mới')).toHaveValue('DT00200');
    expect(onDismiss).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Hủy' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Vẫn rời đi' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(bodies).toEqual([]);
  });

  it('waits for a request on its way: it cannot be called back', async () => {
    const answer = Promise.withResolvers<undefined>();
    server.use(
      http.post('*/partners/:id/code-changes', async () => {
        await answer.promise;
        return HttpResponse.json(partnerCodeChangeFixture, { status: 201 });
      }),
    );
    const { onSent, onDismiss } = renderDialog();
    await fill('DT00200', 'Thống nhất mã');
    await send();

    expect(await screen.findByRole('button', { name: 'Đang gửi…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeDisabled();
    expect(fireEvent.keyDown(document.body, { key: 'Escape' })).toBe(false);

    answer.resolve(undefined);
    await waitFor(() => expect(onSent).toHaveBeenCalledTimes(1));
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
