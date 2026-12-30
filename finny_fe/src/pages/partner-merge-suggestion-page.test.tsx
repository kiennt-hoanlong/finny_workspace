import {
  composePermissionCode,
  EApiErrorCode,
  EAuditModule,
  EPartnerIdentityField,
  EPartnerKind,
  EPermissionAction,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';

import { APP_NAME } from '@/constants';
import {
  hoanLongFixture,
  partnerBankAccountFixture,
  partnerMergeSuggestionBlockedFixture,
  partnerMergeSuggestionClosedBySystemFixture,
  partnerMergeSuggestionFixture,
  partnerMergeSuggestionMergedFixture,
  partnerMergeSuggestionMismatchFixture,
  partnerMergeSuggestionRejectedFixture,
  partnerMergeSuggestionSeenByOtherFixture,
  passMillisecond,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubModalDialogs,
  toRejectedSuggestion,
} from '@/test-utils';

import { PartnerMergeSuggestionPage } from './partner-merge-suggestion-page';
import { RouteError } from './route-error';

import type { IPartner, IPartnerMergeSide, IPartnerMergeSuggestion } from '@finny/shared';

import type { TLocale } from '@/i18n';

const SUGGESTIONS_PATH = '/catalogs/partners/merge-suggestions';
const TAX_CODE_WARNING =
  'Hai đối tác có mã số thuế khác nhau. Hãy xác minh và ghi nội dung xác minh trước khi gộp';
const BLOCKED_TITLE =
  'Hai đối tác khác nhau ở ô Công ty trong nhóm hoặc Pháp nhân tương ứng nên không gộp được';
const SUGGESTED_KEEP = 'Hệ thống chọn sẵn vì được thêm trước';
const CHOOSE_KEEP = 'Chọn làm đối tác giữ lại';
const SELECTED = 'Đang chọn';
const FORBIDDEN = 'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên';

// Whoever reaches the page holds FIN-03 View, which the layout of the directory checks.
// partner-merge-pages.test.tsx shows the others what they get instead.
beforeEach(() => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({
        ...sessionUserFixture,
        permissions: [composePermissionCode(EAuditModule.Fin03, EPermissionAction.View)],
      }),
    ),
  );
});

/**
 * The page offers no decision: neither the card "Xác nhận" nor its "Không phải một đối tượng"
 * (UC 4.9 1c; plan §1.5).
 */
const expectNoDecision = (): void => {
  expect(screen.queryByRole('region', { name: 'Xác nhận' })).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Không phải một đối tượng' }),
  ).not.toBeInTheDocument();
};

/**
 * The compare page on the path the router gives it, under the error boundary of the app, beside the
 * list and the page of a partner it leads to. In Vietnamese by default: the tests quote design 4.9.
 */
const renderAt = (route: string, locale: TLocale = 'vi') =>
  renderWithProviders(
    <Routes>
      <Route element={null} path="catalogs/partners/merge-suggestions" />
      <Route element={null} path="catalogs/partners/:id" />
      <Route
        element={<PartnerMergeSuggestionPage />}
        path="catalogs/partners/merge-suggestions/:suggestionId"
      />
    </Routes>,
    { route, locale, errorElement: <RouteError /> },
  );

const BALANCE_AT_HOAN_LONG: Record<TLocale, string> = {
  vi: 'Công nợ hiện tại tại Hoàn Long',
  en: 'Current balance at Hoàn Long',
};

/**
 * Opens a suggestion, and waits until both cards name the company the user works in: by then
 * the session is read too.
 */
const openSuggestion = async (id: string, locale: TLocale = 'vi') => {
  const result = renderAt(`${SUGGESTIONS_PATH}/${id}`, locale);
  await waitFor(() => expect(screen.getAllByText(BALANCE_AT_HOAN_LONG[locale])).toHaveLength(2));
  return result;
};

const answerSuggestion = (suggestion: IPartnerMergeSuggestion): void => {
  server.use(
    http.get(`*/partner-merge-suggestions/${suggestion.id}`, () => HttpResponse.json(suggestion)),
  );
};

const getCard = (name: string) => screen.getByRole('region', { name });

/** The value under `label` in `card`. */
const getValueOf = (card: HTMLElement, label: string): string | null =>
  within(card).getByText(label).nextElementSibling?.textContent ?? null;

/** Whether the value under `label` in `card` is marked as differing from the partner kept. */
const isMarked = (card: HTMLElement, label: string): boolean =>
  within(card).getByText(label).nextElementSibling?.hasAttribute('data-mismatch') ?? false;

type TCommand = 'confirm' | 'reject';

interface ICommandHandling {
  /** The answer. None leaves it to the default handler, which decides as the API would. */
  answer?: () => Response;
  /** Holds the answer until it resolves: the command stays on its way. */
  gate?: Promise<unknown>;
  /** The suggestion as read from the answer on: what the page finds when it reads it again. */
  after?: IPartnerMergeSuggestion;
  /** Holds that reading until it resolves. */
  reading?: Promise<unknown>;
}

/** A gate for `handleCommand`: the answer waits until `open` is called. */
const createGate = () => {
  const { promise, resolve } = Promise.withResolvers<undefined>();
  return { promise, open: () => resolve(undefined) };
};

/** Takes over `command` on any suggestion, and gives the bodies it is sent. */
const handleCommand = (
  command: TCommand,
  { answer, gate, after, reading }: ICommandHandling = {},
): unknown[] => {
  const bodies: unknown[] = [];
  let isAnswered = false;
  server.use(
    http.post(`*/partner-merge-suggestions/:id/${command}`, async ({ request }) => {
      bodies.push(await request.clone().json());
      await gate;
      isAnswered = true;
      return answer?.();
    }),
  );
  if (after) {
    server.use(
      http.get(`*/partner-merge-suggestions/${after.id}`, async () => {
        if (!isAnswered) return undefined;
        await reading;
        return HttpResponse.json(after);
      }),
    );
  }
  return bodies;
};

/** The API refuses with `code`, as its error body says it. */
const refusal = (code: EApiErrorCode, status: number) => () =>
  HttpResponse.json({ code, message: 'Refused' }, { status });

/**
 * The frame around the failure `alert` has the focus, not the alert itself: a screen reader reads
 * the alert once.
 */
const expectFocusAround = (alert: HTMLElement): void => {
  expect(alert.parentElement).toHaveFocus();
};

const CODE_LABEL = 'Type the code of the partner being merged to confirm';

/** Types `code` in the card "Confirm", then clicks "Confirm merge". */
const confirmWith = async (code: string): Promise<void> => {
  await userEvent.type(screen.getByLabelText(CODE_LABEL), code);
  await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));
};

const REJECT = 'Reject the suggestion';
const REJECT_DIALOG = 'Reject the merge suggestion';

/** Opens the dialog of "Not the same party", types `reason`, then rejects. */
const rejectWith = async (reason: string): Promise<void> => {
  await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));
  await userEvent.type(screen.getByLabelText('Reason'), reason);
  await userEvent.click(screen.getByRole('button', { name: REJECT }));
};

type TRouter = ReturnType<typeof renderAt>['router'];

/** A merge that went through opens "Lịch sử gộp" of the partner kept (UC 4.9 step 7). */
const expectLedTo = async (router: TRouter, keptId: string): Promise<void> =>
  waitFor(() =>
    expect(router.state.location).toMatchObject({
      pathname: `/catalogs/partners/${keptId}`,
      hash: '#merge-history',
    }),
  );

/** What the corner of the screen says of pms-1 rejected (UC 4.9 3a). */
const REJECTED =
  'DT00131 and DT00125 are recorded as two partners. The system will not suggest this pair again by itself';
const CHANGED_BY_OTHERS = 'Someone else changed this data. Reload the page';
const DECIDED_BY_OTHERS = 'Someone else has just done this. Reload the page';
const UNEXPECTED = 'Something went wrong. Please try again.';
/** 4a: said once the suggestion was read again, and still waits. */
const NOTHING_CHANGED = 'The merge failed and nothing changed. Try again';

/** pms-1 as read once someone else merged it first. */
const mergedByOthers: IPartnerMergeSuggestion = {
  ...partnerMergeSuggestionMergedFixture,
  id: 'pms-1',
};

/** The same, decided by the user of the page. */
const byViewer = (suggestion: IPartnerMergeSuggestion): IPartnerMergeSuggestion => ({
  ...suggestion,
  decision: suggestion.decision && {
    ...suggestion.decision,
    decidedBy: { id: sessionUserFixture.id, name: sessionUserFixture.name },
  },
});
const MISA_REMINDER = /^Remember to merge them in the MISA/;

describe('PartnerMergeSuggestionPage', () => {
  it('compares the two partners for an accountant, keeping the one the system chose (design 4.9, S4)', async () => {
    const { container } = await openSuggestion('pms-1');

    expect(screen.getByRole('heading', { level: 1, name: 'Đề xuất gộp' })).toBeInTheDocument();
    expect(screen.getByText('Chờ xác nhận')).toBeInTheDocument();
    expect(screen.getByText('Căn cứ: Trùng mã số thuế, Tên gần giống')).toBeInTheDocument();

    const minhAn = getCard('DT00131 Cty Minh An');
    expect(within(minhAn).getByRole('radio')).not.toBeChecked();
    expect(within(minhAn).getByRole('radio')).toBeEnabled();
    expect(within(minhAn).getByText(CHOOSE_KEEP)).toBeInTheDocument();
    expect(within(minhAn).queryByText(SELECTED)).not.toBeInTheDocument();
    expect(getValueOf(minhAn, 'Tư cách')).toBe('Khách hàng');
    expect(getValueOf(minhAn, 'Địa chỉ')).toBe('Chưa có');
    expect(getValueOf(minhAn, 'Tài khoản ngân hàng')).toBe('Chưa có');
    expect(getValueOf(minhAn, 'Công nợ hiện tại tại Hoàn Long')).toBe('Không có');

    const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');
    expect(within(vatTu).getByRole('radio')).toBeChecked();
    expect(within(vatTu).getByText('Đối tác giữ lại')).toBeInTheDocument();
    expect(within(vatTu).getByText(SUGGESTED_KEEP)).toBeInTheDocument();
    expect(within(vatTu).getByText(SELECTED)).toBeInTheDocument();
    expect(getValueOf(vatTu, 'Tài khoản ngân hàng')).toBe('Vietcombank · 0011004567890');
    expect(getValueOf(vatTu, 'Địa chỉ')).toBe('12 Lê Thanh Nghị, Hai Bà Trưng, Hà Nội');

    const impact = getCard('Khi xác nhận gộp');
    expect(getValueOf(impact, 'Chứng từ chưa ghi sổ sẽ chuyển')).toBe('0');
    expect(getValueOf(impact, 'Chứng từ đã ghi sổ sẽ giữ nguyên')).toBe('0');
    expect(getValueOf(impact, 'Tên gọi khác thêm vào DT00125')).toBe('Cty Minh An');
    expect(
      within(impact).getByText('Dòng công nợ chỉ hiện với Kế toán, Kế toán trưởng'),
    ).toBeInTheDocument();
    expect(
      within(impact).getByText(
        'Bút toán đã ghi sổ của đối tác bị gộp vẫn mang mã cũ cho tới khi bạn sửa ô đối tác. ' +
          'Hãy sửa, hủy bút toán cần sửa trước khi gộp; sửa sau khi gộp thì chọn đối tác giữ lại ở ô đối tác',
      ),
    ).toBeInTheDocument();

    expect(getCard('Xác nhận')).toBeInTheDocument();
    expect(screen.queryByText('Đề xuất đang chờ kế toán xác nhận')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mismatch]')).toBeNull();
  });

  it('moves the choice, and what the merge adds, to the other partner (P0-T10.4)', async () => {
    await openSuggestion('pms-1');
    const minhAn = getCard('DT00131 Cty Minh An');
    const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');

    await userEvent.click(within(minhAn).getByText(CHOOSE_KEEP));

    expect(within(minhAn).getByRole('radio')).toBeChecked();
    expect(within(minhAn).getByText('Đối tác giữ lại')).toBeInTheDocument();
    expect(within(minhAn).getByText(SELECTED)).toBeInTheDocument();
    // Only the partner the system chose says why it was chosen, and only while kept.
    expect(within(minhAn).queryByText(SUGGESTED_KEEP)).not.toBeInTheDocument();
    expect(within(vatTu).getByText(CHOOSE_KEEP)).toBeInTheDocument();
    expect(within(vatTu).queryByText(SELECTED)).not.toBeInTheDocument();
    expect(within(vatTu).queryByText(SUGGESTED_KEEP)).not.toBeInTheDocument();
    expect(getValueOf(getCard('Khi xác nhận gộp'), 'Tên gọi khác thêm vào DT00131')).toBe(
      'Công ty TNHH Vật tư Minh An',
    );

    await userEvent.click(within(vatTu).getByText(CHOOSE_KEEP));

    expect(within(vatTu).getByText(SUGGESTED_KEEP)).toBeInTheDocument();
  });

  it('moves the choice with the arrow keys, the two options being one group', async () => {
    await openSuggestion('pms-1');
    const vatTu = within(getCard('DT00125 Công ty TNHH Vật tư Minh An')).getByRole('radio');

    act(() => vatTu.focus());
    await userEvent.keyboard('{ArrowUp}');

    expect(within(getCard('DT00131 Cty Minh An')).getByRole('radio')).toBeChecked();
    expect(vatTu).not.toBeChecked();
  });

  it('names each option after its partner, for a screen reader listing the controls', async () => {
    await openSuggestion('pms-1');

    const minhAn = within(getCard('DT00131 Cty Minh An')).getByRole('radio');
    expect(minhAn).toHaveAccessibleName(`${CHOOSE_KEEP} DT00131 Cty Minh An`);
    expect(minhAn).not.toHaveAccessibleDescription();
    const vatTu = within(getCard('DT00125 Công ty TNHH Vật tư Minh An')).getByRole('radio');
    expect(vatTu).toHaveAccessibleName('Đối tác giữ lại DT00125 Công ty TNHH Vật tư Minh An');
    expect(vatTu).toHaveAccessibleDescription(SUGGESTED_KEEP);
  });

  it('counts the vouchers of the partner merged away, whichever it is (P0-T10.4)', async () => {
    answerSuggestion({
      ...partnerMergeSuggestionFixture,
      first: {
        ...partnerMergeSuggestionFixture.first,
        ifMerged: {
          unpostedVouchers: [{ voucherType: 'chứng từ chi tiền', count: 2 }],
          postedVoucherCount: 4,
          aliasesAdded: ['Cty Minh An'],
        },
      },
      second: {
        ...partnerMergeSuggestionFixture.second,
        ifMerged: {
          unpostedVouchers: [],
          postedVoucherCount: 0,
          aliasesAdded: ['Công ty TNHH Vật tư Minh An', 'Vật tư Minh An'],
        },
      },
    });
    await openSuggestion('pms-1');

    expect(getValueOf(getCard('Khi xác nhận gộp'), 'Chứng từ chưa ghi sổ sẽ chuyển')).toBe(
      '2 (chứng từ chi tiền: 2)',
    );
    expect(getValueOf(getCard('Khi xác nhận gộp'), 'Chứng từ đã ghi sổ sẽ giữ nguyên')).toBe('4');

    await userEvent.click(within(getCard('DT00131 Cty Minh An')).getByText(CHOOSE_KEEP));

    const impact = getCard('Khi xác nhận gộp');
    expect(getValueOf(impact, 'Chứng từ chưa ghi sổ sẽ chuyển')).toBe('0');
    expect(getValueOf(impact, 'Chứng từ đã ghi sổ sẽ giữ nguyên')).toBe('0');
    expect(getValueOf(impact, 'Tên gọi khác thêm vào DT00131')).toBe(
      'Công ty TNHH Vật tư Minh An, Vật tư Minh An',
    );
  });

  it('shows someone who cannot decide the choice, without letting them change it (design 4.9, S3)', async () => {
    answerSuggestion(partnerMergeSuggestionSeenByOtherFixture);
    await openSuggestion('pms-1');

    const waiting = screen.getByRole('status');
    expect(waiting).toHaveTextContent('Đề xuất đang chờ kế toán xác nhận');
    expect(waiting).toHaveTextContent(
      'Kế toán, Kế toán trưởng xem hai đối tác và quyết định gộp hoặc không.',
    );
    const minhAn = within(getCard('DT00131 Cty Minh An')).getByRole('radio');
    const vatTu = within(getCard('DT00125 Công ty TNHH Vật tư Minh An')).getByRole('radio');
    expect(minhAn).toBeDisabled();
    expect(vatTu).toBeDisabled();
    expect(vatTu).toBeChecked();

    await userEvent.click(within(getCard('DT00131 Cty Minh An')).getByText(CHOOSE_KEEP));

    expect(vatTu).toBeChecked();
    const impact = getCard('Khi xác nhận gộp');
    expect(
      within(impact).queryByText('Dòng công nợ chỉ hiện với Kế toán, Kế toán trưởng'),
    ).not.toBeInTheDocument();
    expect(within(impact).queryByText(/^Bút toán điều chỉnh/)).not.toBeInTheDocument();
    expectNoDecision();
  });

  it('shows the choice of the system again to someone who may no longer decide (design 4.9, S3)', async () => {
    const { queryClient } = await openSuggestion('pms-1');
    await userEvent.click(within(getCard('DT00131 Cty Minh An')).getByText(CHOOSE_KEEP));
    // Their role was taken away meanwhile: the page reads the suggestion again.
    answerSuggestion(partnerMergeSuggestionSeenByOtherFixture);

    await act(async () => {
      await queryClient.invalidateQueries();
    });

    // The query tells the page of the answer a moment after it came.
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Đề xuất đang chờ kế toán xác nhận',
    );
    const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');
    expect(within(vatTu).getByRole('radio')).toBeChecked();
    expect(within(vatTu).getByText(SUGGESTED_KEEP)).toBeInTheDocument();
    expect(within(getCard('DT00131 Cty Minh An')).getByRole('radio')).not.toBeChecked();
    expect(getValueOf(getCard('Khi xác nhận gộp'), 'Tên gọi khác thêm vào DT00125')).toBe(
      'Cty Minh An',
    );
  });

  it('warns someone who cannot decide of differing tax codes, after the impact', async () => {
    answerSuggestion({ ...partnerMergeSuggestionMismatchFixture, viewer: { canDecide: false } });
    await openSuggestion('pms-2');

    const warning = screen.getByRole('alert');
    expect(warning).toHaveTextContent(TAX_CODE_WARNING);
    expect(getCard('Khi xác nhận gộp').compareDocumentPosition(warning)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expectNoDecision();
  });

  it('marks the differing tax code on the partner merged away (design 4.9, S5)', async () => {
    await openSuggestion('pms-2');

    expect(screen.getByText('Căn cứ: Tên gần giống')).toBeInTheDocument();
    const warning = screen.getByRole('alert');
    expect(warning).toHaveTextContent(TAX_CODE_WARNING);
    expect(warning).toHaveTextContent(
      'Lần gộp này được đánh dấu lệch danh tính trong thông báo kiểm soát và báo cáo ngoại lệ.',
    );
    // Right before the card that asks for the verification note.
    expect(warning.nextElementSibling).toBe(getCard('Xác nhận'));
    const inHoaSen = getCard('DT00136 In Hoa Sen');
    const coPhan = getCard('DT00126 Công ty CP In Hoa Sen');
    expect(getValueOf(inHoaSen, 'Mã số thuế')).toBe('0108765439');
    expect(isMarked(inHoaSen, 'Mã số thuế')).toBe(true);
    expect(isMarked(coPhan, 'Mã số thuế')).toBe(false);

    await userEvent.click(within(inHoaSen).getByText(CHOOSE_KEEP));

    expect(isMarked(inHoaSen, 'Mã số thuế')).toBe(false);
    expect(getValueOf(coPhan, 'Mã số thuế')).toBe('0108765432');
    expect(isMarked(coPhan, 'Mã số thuế')).toBe(true);
  });

  it('rules the merge out when only one partner is a group company (design 4.9, S6)', async () => {
    await openSuggestion('pms-3');

    expect(screen.getByText('Căn cứ: Trùng mã số thuế, Trùng tên')).toBeInTheDocument();
    const blocked = screen.getByRole('alert');
    expect(blocked).toHaveTextContent(BLOCKED_TITLE);
    expect(blocked).toHaveTextContent('Hãy sửa cho giống nhau trước khi gộp');
    const mindra = getCard('DT00142 Mindra');
    expect(blocked.compareDocumentPosition(mindra)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    const congTyMindra = getCard('DT00141 Công ty Mindra');
    expect(getValueOf(congTyMindra, 'Công ty trong nhóm')).toBe('Có · Pháp nhân tương ứng: Mindra');
    expect(isMarked(congTyMindra, 'Công ty trong nhóm')).toBe(false);
    expect(getValueOf(mindra, 'Công ty trong nhóm')).toBe('Không');
    expect(isMarked(mindra, 'Công ty trong nhóm')).toBe(true);
    expect(screen.queryByRole('region', { name: 'Khi xác nhận gộp' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Xác nhận gộp' })).toBeDisabled();

    await userEvent.click(within(mindra).getByText(CHOOSE_KEEP));

    expect(isMarked(mindra, 'Công ty trong nhóm')).toBe(false);
    expect(isMarked(congTyMindra, 'Công ty trong nhóm')).toBe(true);
  });

  it('warns only of the block when the identities differ too (open question 7)', async () => {
    answerSuggestion({
      ...partnerMergeSuggestionBlockedFixture,
      identityMismatches: [EPartnerIdentityField.TaxCode],
    });
    await openSuggestion('pms-3');

    // One alert: the one that rules the merge out.
    expect(screen.getByRole('alert')).toHaveTextContent(BLOCKED_TITLE);
    expect(screen.queryByText(TAX_CODE_WARNING)).not.toBeInTheDocument();
    expect(isMarked(getCard('DT00142 Mindra'), 'Mã số thuế')).toBe(true);
    // The card asks for the note whenever the identities differ (DECIDE data mapping): a refusal
    // that asks for it (3b) finds its box.
    expect(within(getCard('Xác nhận')).getByLabelText('Nội dung xác minh')).toBeInTheDocument();
  });

  describe('the row "Số giấy tờ" (UC 4.9, 2b)', () => {
    const ID_NUMBER = 'Số giấy tờ';

    /** The labels of the rows of `card`, in order. */
    const getLabelsOf = (card: HTMLElement) =>
      within(card)
        .getAllByRole('term')
        .map((term) => term.textContent);

    /**
     * `side` recorded as a person, with their numbers as the API sends them to this page: all but
     * the last 4 characters masked (QT-34).
     */
    const asPerson = (
      side: IPartnerMergeSide,
      numbers: Pick<IPartner, 'taxCode' | 'identityNo'>,
    ): IPartnerMergeSide => ({
      ...side,
      partner: { ...side.partner, ...numbers, kind: EPartnerKind.Individual },
    });

    // Both partners of pms-1 have the tax code 0101234567.
    const minhAnAsPerson = asPerson(partnerMergeSuggestionFixture.first, {
      taxCode: '******4567',
      identityNo: '********1234',
    });
    const vatTuAsPerson = asPerson(partnerMergeSuggestionFixture.second, {
      taxCode: '******4567',
      identityNo: '********5678',
    });

    /** pms-1 between two people whose ID numbers differ: DT00131 is the one merged away. */
    const twoPeople: IPartnerMergeSuggestion = {
      ...partnerMergeSuggestionFixture,
      first: minhAnAsPerson,
      second: vatTuAsPerson,
      identityMismatches: [EPartnerIdentityField.IdentityNo],
    };

    it('leaves it out for two organizations, which have no ID number', async () => {
      await openSuggestion('pms-1');

      expect(getLabelsOf(getCard('DT00131 Cty Minh An'))).not.toContain(ID_NUMBER);
      expect(getLabelsOf(getCard('DT00125 Công ty TNHH Vật tư Minh An'))).not.toContain(ID_NUMBER);
    });

    it.each([
      {
        person: 'DT00131',
        suggestion: { ...partnerMergeSuggestionFixture, first: minhAnAsPerson },
        shown: { minhAn: '********1234', vatTu: 'Chưa có' },
      },
      {
        person: 'DT00125',
        suggestion: { ...partnerMergeSuggestionFixture, second: vatTuAsPerson },
        shown: { minhAn: 'Chưa có', vatTu: '********5678' },
      },
      {
        person: 'DT00131, with no ID number',
        suggestion: {
          ...partnerMergeSuggestionFixture,
          first: asPerson(partnerMergeSuggestionFixture.first, {
            taxCode: '******4567',
            identityNo: null,
          }),
        },
        shown: { minhAn: 'Chưa có', vatTu: 'Chưa có' },
      },
    ])(
      'shows it on both cards, after the tax code, once one partner is a person: $person',
      async ({ suggestion, shown }) => {
        answerSuggestion(suggestion);
        const { container } = await openSuggestion('pms-1');

        const minhAn = getCard('DT00131 Cty Minh An');
        const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');
        // The same rows side by side.
        const rows = [
          'Mã số thuế',
          ID_NUMBER,
          'Tư cách',
          'Công ty trong nhóm',
          'Địa chỉ',
          'Tài khoản ngân hàng',
          'Công nợ hiện tại tại Hoàn Long',
        ];
        expect(getLabelsOf(minhAn)).toEqual(rows);
        expect(getLabelsOf(vatTu)).toEqual(rows);
        // As the API sends it, masked (QT-34).
        expect(getValueOf(minhAn, ID_NUMBER)).toBe(shown.minhAn);
        expect(getValueOf(vatTu, ID_NUMBER)).toBe(shown.vatTu);
        // No number differs: DT00131, merged away, has nothing marked.
        expect(container.querySelector('[data-mismatch]')).toBeNull();
      },
    );

    it.each([
      {
        fields: [EPartnerIdentityField.TaxCode],
        // One person recorded twice: under a tax code of 10 digits, and under the 12 of their ID
        // number, which serve as their tax code since 01/07/2025 (QT-04 c).
        vatTu: { taxCode: '********1234', identityNo: '********1234' },
        title: TAX_CODE_WARNING,
        isTaxCodeMarked: true,
        isIdentityNoMarked: false,
      },
      {
        fields: [EPartnerIdentityField.IdentityNo],
        vatTu: { taxCode: '******4567', identityNo: '********5678' },
        title:
          'Hai đối tác có số giấy tờ khác nhau. Hãy xác minh và ghi nội dung xác minh trước khi gộp',
        isTaxCodeMarked: false,
        isIdentityNoMarked: true,
      },
      {
        fields: [EPartnerIdentityField.TaxCode, EPartnerIdentityField.IdentityNo],
        vatTu: { taxCode: '******8901', identityNo: '********5678' },
        title:
          'Hai đối tác có mã số thuế và số giấy tờ khác nhau. Hãy xác minh và ghi nội dung xác minh trước khi gộp',
        isTaxCodeMarked: true,
        isIdentityNoMarked: true,
      },
    ])(
      'names and marks only the numbers that differ between two people: $fields (UC 4.9, 2a, 2b)',
      async (mismatch) => {
        answerSuggestion({
          ...partnerMergeSuggestionFixture,
          first: minhAnAsPerson,
          second: asPerson(partnerMergeSuggestionFixture.second, mismatch.vatTu),
          identityMismatches: mismatch.fields,
        });
        await openSuggestion('pms-1');

        expect(screen.getByRole('alert')).toHaveTextContent(mismatch.title);
        // On DT00131 only, the partner merged away.
        const minhAn = getCard('DT00131 Cty Minh An');
        expect(isMarked(minhAn, 'Mã số thuế')).toBe(mismatch.isTaxCodeMarked);
        expect(isMarked(minhAn, ID_NUMBER)).toBe(mismatch.isIdentityNoMarked);
        const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');
        expect(isMarked(vatTu, 'Mã số thuế')).toBe(false);
        expect(isMarked(vatTu, ID_NUMBER)).toBe(false);
      },
    );

    it('marks the differing ID number on the person merged away, whichever it is', async () => {
      answerSuggestion(twoPeople);
      await openSuggestion('pms-1');
      const minhAn = getCard('DT00131 Cty Minh An');
      const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');

      expect(isMarked(minhAn, ID_NUMBER)).toBe(true);
      expect(isMarked(vatTu, ID_NUMBER)).toBe(false);
      // Their tax codes are the same.
      expect(isMarked(minhAn, 'Mã số thuế')).toBe(false);

      await userEvent.click(within(minhAn).getByText(CHOOSE_KEEP));

      expect(isMarked(minhAn, ID_NUMBER)).toBe(false);
      expect(getValueOf(vatTu, ID_NUMBER)).toBe('********5678');
      expect(isMarked(vatTu, ID_NUMBER)).toBe(true);
    });

    it('marks no ID number once the suggestion is decided', async () => {
      answerSuggestion(toRejectedSuggestion(twoPeople, 'Hai người khác nhau, chỉ trùng tên'));
      const { container } = await openSuggestion('pms-1');

      expect(getValueOf(getCard('DT00131 Cty Minh An'), ID_NUMBER)).toBe('********1234');
      expect(container.querySelector('[data-mismatch]')).toBeNull();
    });
  });

  it('shows every bank account and every balance line the API sends (QT-11.1 b, c)', async () => {
    answerSuggestion({
      ...partnerMergeSuggestionFixture,
      first: {
        ...partnerMergeSuggestionFixture.first,
        balances: [
          {
            company: { id: hoanLongFixture.id, code: hoanLongFixture.code, name: 'Hoàn Long' },
            hasBalance: true,
            receivable: 15_000_000,
            payable: 0,
            unpostedVoucherCount: 2,
          },
          {
            company: null,
            hasBalance: null,
            receivable: null,
            payable: null,
            unpostedVoucherCount: null,
          },
        ],
      },
      second: {
        ...partnerMergeSuggestionFixture.second,
        bankAccounts: [
          partnerBankAccountFixture,
          { ...partnerBankAccountFixture, id: 'pba-2', accountNo: '0099887766', isActive: false },
        ],
      },
    });
    await openSuggestion('pms-1');

    const minhAn = getCard('DT00131 Cty Minh An');
    expect(getValueOf(minhAn, 'Công nợ hiện tại tại Hoàn Long')).toBe(
      'Phải thu 15.000.000 đ · 2 chứng từ chưa ghi sổ',
    );
    expect(getValueOf(minhAn, 'Công nợ hiện tại')).toBe(
      'Đối tác còn công nợ hoặc chứng từ chưa ghi sổ ở pháp nhân khác trong nhóm',
    );
    const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');
    expect(within(vatTu).getByText('Vietcombank · 0011004567890')).toBeInTheDocument();
    expect(within(vatTu).getByText('Vietcombank · 0099887766 (Ngừng dùng)')).toBeInTheDocument();
  });

  it('says what was merged into what, without the choice (plan §1.5)', async () => {
    await openSuggestion('pms-4');

    expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();
    const outcome = screen.getByRole('status');
    expect(outcome).toHaveTextContent('Đã gộp DT00131 vào DT00125, chuyển 0 chứng từ chưa ghi sổ');
    expect(
      within(outcome).getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
    // The reminder goes with the answer to the confirm, once (QT-13.7 c): pms-4 still lists
    // Hoàn Long.
    expect(screen.queryByText(/Nhớ gộp bên MISA/)).not.toBeInTheDocument();
    // Only the outcome of the viewer's own command takes the focus.
    expect(document.body).toHaveFocus();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Khi xác nhận gộp' })).not.toBeInTheDocument();
    expectNoDecision();
  });

  it('counts the vouchers moved as the other figures of the page, with thousands dots', async () => {
    const { decision } = partnerMergeSuggestionMergedFixture;
    answerSuggestion({
      ...partnerMergeSuggestionMergedFixture,
      decision: decision ? { ...decision, movedVoucherCount: 1203 } : null,
    });
    await openSuggestion('pms-4');

    expect(screen.getByRole('status')).toHaveTextContent(
      'Đã gộp DT00131 vào DT00125, chuyển 1.203 chứng từ chưa ghi sổ',
    );
  });

  it('draws no outcome rather than a count the API left out', async () => {
    const { decision } = partnerMergeSuggestionMergedFixture;
    answerSuggestion({
      ...partnerMergeSuggestionMergedFixture,
      decision: decision ? { ...decision, movedVoucherCount: null } : null,
    });
    await openSuggestion('pms-4');

    expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('gives the reason of the accountant who rejected, without the warnings (plan §1.5)', async () => {
    const { container } = await openSuggestion('pms-5');

    expect(screen.getByText('Từ chối')).toBeInTheDocument();
    const outcome = screen.getByRole('status');
    expect(outcome).toHaveTextContent('Lý do từ chối');
    expect(outcome).toHaveTextContent('Hai công ty khác nhau, chỉ trùng tên thương mại');
    // pms-5 still lists the tax codes as differing.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mismatch]')).toBeNull();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Khi xác nhận gộp' })).not.toBeInTheDocument();
    expectNoDecision();
  });

  it('draws no reason frame rather than one with no reason in it', async () => {
    const { decision } = partnerMergeSuggestionRejectedFixture;
    answerSuggestion({
      ...partnerMergeSuggestionRejectedFixture,
      decision: decision ? { ...decision, rejectReason: null } : null,
    });
    await openSuggestion('pms-5');

    expect(screen.getByText('Từ chối')).toBeInTheDocument();
    expect(screen.queryByText('Lý do từ chối')).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('drops the block and its mark once an accountant rejected the pair (QT-13.1 b)', async () => {
    answerSuggestion(
      toRejectedSuggestion(partnerMergeSuggestionBlockedFixture, 'Hai pháp nhân khác nhau'),
    );
    const { container } = await openSuggestion('pms-3');

    expect(screen.getByRole('status')).toHaveTextContent('Hai pháp nhân khác nhau');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(container.querySelector('[data-mismatch]')).toBeNull();
  });

  it('says where the partner went when the system closed the suggestion (QT-13.6 b)', async () => {
    await openSuggestion('pms-6');

    expect(screen.getByText('Từ chối')).toBeInTheDocument();
    const outcome = screen.getByRole('status');
    expect(outcome).toHaveTextContent('Lý do từ chối');
    expect(outcome).toHaveTextContent('Đối tác đã gộp vào DT00125');
    expect(
      within(outcome).getByRole('link', { name: 'Mở DT00125 Công ty TNHH Vật tư Minh An' }),
    ).toHaveAttribute('href', '/catalogs/partners/pt-125');
    expectNoDecision();
  });

  it('starts again from the partner the system chose when another suggestion opens', async () => {
    // DT00131 is paired with DT00128 too, which the system keeps this time.
    answerSuggestion({
      ...partnerMergeSuggestionFixture,
      id: 'pms-7',
      second: partnerMergeSuggestionClosedBySystemFixture.second,
      suggestedKeepId: partnerMergeSuggestionClosedBySystemFixture.second.partner.id,
    });
    const { router } = await openSuggestion('pms-7');
    await act(async () => {
      await router.navigate(`${SUGGESTIONS_PATH}/pms-1`);
    });
    const minhAn = await screen.findByRole('region', { name: 'DT00131 Cty Minh An' });
    await userEvent.click(within(minhAn).getByText(CHOOSE_KEEP));
    expect(within(minhAn).getByRole('radio')).toBeChecked();

    // Back to the suggestion already read, which shows at once.
    await act(async () => {
      await router.navigate(-1);
    });

    const minhAnHaNoi = getCard('DT00128 Minh An Hà Nội');
    expect(within(minhAnHaNoi).getByRole('radio')).toBeChecked();
    expect(within(minhAnHaNoi).getByText(SUGGESTED_KEEP)).toBeInTheDocument();
    expect(within(getCard('DT00131 Cty Minh An')).getByRole('radio')).not.toBeChecked();
  });

  it('leads back to the list and the directory, and names the tab (P0-T10.4)', async () => {
    await openSuggestion('pms-1');

    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn' });
    expect(within(breadcrumb).getByRole('link', { name: 'Danh bạ đối tác' })).toHaveAttribute(
      'href',
      '/catalogs/partners',
    );
    expect(within(breadcrumb).getByRole('link', { name: 'Đề xuất gộp' })).toHaveAttribute(
      'href',
      SUGGESTIONS_PATH,
    );
    await waitFor(() => expect(document.title).toContain('Đề xuất gộp'));
  });

  it.each([
    ['NOT_FOUND', EApiErrorCode.NotFound, 404],
    ['BAD_REQUEST', EApiErrorCode.BadRequest, 400],
  ])('says the page does not exist on %s', async (_name, code, status) => {
    server.use(
      http.get('*/partner-merge-suggestions/pms-1', () => HttpResponse.json({ code }, { status })),
    );
    renderAt(`${SUGGESTIONS_PATH}/pms-1`);

    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });

  it('says the page does not exist for a suggestion the API does not know', async () => {
    renderAt(`${SUGGESTIONS_PATH}/pms-404`);

    expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
  });

  it.each([
    ['FORBIDDEN', EApiErrorCode.Forbidden],
    ['PERMISSION_DENIED', EApiErrorCode.PermissionDenied],
  ])('says the user may not see the page on %s', async (_name, code) => {
    server.use(
      http.get('*/partner-merge-suggestions/pms-1', () =>
        HttpResponse.json({ code }, { status: 403 }),
      ),
    );
    renderAt(`${SUGGESTIONS_PATH}/pms-1`);

    expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
  });

  describe('names the tab after the list, with the one title of the page,', () => {
    const expectTabOfTheList = (): void => {
      expect(document.title).toBe(`Đề xuất gộp | ${APP_NAME}`);
      expect(document.head.querySelectorAll('title')).toHaveLength(1);
    };

    it('once the suggestion is here', async () => {
      await openSuggestion('pms-1');

      expectTabOfTheList();
    });

    it('while the suggestion loads', async () => {
      const answer = createGate();
      server.use(
        http.get('*/partner-merge-suggestions/pms-1', async () => {
          // Then on to the default answer.
          await answer.promise;
        }),
      );
      const { container } = renderAt(`${SUGGESTIONS_PATH}/pms-1`);
      // The placeholder of the loader.
      await waitFor(() => expect(container.querySelector('[aria-busy="true"]')).not.toBeNull());

      expectTabOfTheList();

      answer.open();
      expect(
        await screen.findByRole('region', { name: 'DT00131 Cty Minh An' }),
      ).toBeInTheDocument();
      expectTabOfTheList();
    });

    it('on a suggestion that does not exist', async () => {
      renderAt(`${SUGGESTIONS_PATH}/pms-404`);

      expect(await screen.findByText('Không tìm thấy trang')).toBeInTheDocument();
      expectTabOfTheList();
    });

    it('when the server refuses a session that still claims View', async () => {
      server.use(
        http.get('*/partner-merge-suggestions/pms-1', () =>
          HttpResponse.json({ code: EApiErrorCode.PermissionDenied }, { status: 403 }),
        ),
      );
      renderAt(`${SUGGESTIONS_PATH}/pms-1`);

      expect(await screen.findByText(FORBIDDEN)).toBeInTheDocument();
      expectTabOfTheList();
    });
  });

  describe('when the server fails', () => {
    beforeEach(() => {
      // React Router reports what the boundary caught; that is the point of this test.
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('leaves the failure to the error boundary, with its request id', async () => {
      server.use(
        http.get('*/partner-merge-suggestions/pms-1', () =>
          HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'boom', requestId: 'req-42' },
            { status: 500 },
          ),
        ),
      );
      renderAt(`${SUGGESTIONS_PATH}/pms-1`);

      expect(await screen.findByRole('alert')).toHaveTextContent('Đã có lỗi xảy ra');
      expect(screen.getByText('Mã yêu cầu: req-42')).toBeInTheDocument();
    });
  });

  describe('confirming the merge (P0-T10.5)', () => {
    it('US-04 H20 merges, then opens "Lịch sử gộp" of the partner kept (P0-T10-S1)', async () => {
      const bodies = handleCommand('confirm');
      const { router } = await openSuggestion('pms-1');

      await userEvent.type(screen.getByLabelText('Gõ mã đối tác bị gộp để xác nhận'), 'dt00131');
      await userEvent.click(screen.getByRole('button', { name: 'Xác nhận gộp' }));

      await expectLedTo(router, 'pt-125');
      // What the page of the partner kept reminds of MISA with (QT-13.7 c).
      expect(router.state.location.state).toMatchObject({
        mergeDone: {
          merged: { code: 'DT00131' },
          kept: { code: 'DT00125' },
          misaCompanies: [{ name: 'Hoàn Long' }],
        },
      });
      const toast = screen.getByRole('status');
      expect(toast).toHaveTextContent('Đã gộp DT00131 vào DT00125, chuyển 0 chứng từ chưa ghi sổ');
      expect(toast).toHaveTextContent('Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125');
      // The code typed, as the API takes it; no note, the identities matching.
      expect(bodies).toStrictEqual([{ keepPartnerId: 'pt-125', typedCode: 'DT00131' }]);
    });

    it('asks for the code of the other partner once the partner kept is switched (3c)', async () => {
      const bodies = handleCommand('confirm');
      const { router } = await openSuggestion('pms-1', 'en');
      await userEvent.click(within(getCard('DT00131 Cty Minh An')).getByText('Keep this partner'));

      await confirmWith('DT00131');

      expect(
        await screen.findByText('This is not the code of the partner being merged. Type DT00125'),
      ).toBeInTheDocument();
      await userEvent.clear(screen.getByLabelText(CODE_LABEL));
      await confirmWith('DT00125');

      await expectLedTo(router, 'pt-131');
      expect(bodies).toStrictEqual([{ keepPartnerId: 'pt-131', typedCode: 'DT00125' }]);
    });

    it('sends the verification note, trimmed, when the tax codes differ (2a, 3b)', async () => {
      const bodies = handleCommand('confirm');
      const { router } = await openSuggestion('pms-2', 'en');

      await confirmWith('DT00136');

      expect(
        await screen.findByText('Enter a verification note before merging'),
      ).toBeInTheDocument();
      await userEvent.type(screen.getByLabelText('Verification note'), '  Đã gọi điện xác minh  ');
      await userEvent.click(screen.getByRole('button', { name: 'Confirm merge' }));

      await expectLedTo(router, 'pt-126');
      expect(bodies).toStrictEqual([
        { keepPartnerId: 'pt-126', typedCode: 'DT00136', verificationNote: 'Đã gọi điện xác minh' },
      ]);
    });

    it('keeps the merge locked for a pair that differs in group company (2c)', async () => {
      const bodies = handleCommand('confirm');
      await openSuggestion('pms-3', 'en');
      const confirm = screen.getByRole('button', { name: 'Confirm merge' });

      await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00142{Enter}');
      await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));

      expect(confirm).toBeDisabled();
      expect(screen.getByRole('dialog', { name: REJECT_DIALOG })).toBeInTheDocument();
      expect(bodies).toHaveLength(0);
    });

    it('says in the card, focused, that nothing changed, keeping the code typed (4a)', async () => {
      handleCommand('confirm', { answer: refusal(EApiErrorCode.Internal, 500) });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const card = getCard('Confirm');
      const failure = await within(card).findByRole('alert');
      await waitFor(() => expect(failure).toHaveTextContent(NOTHING_CHANGED));
      expectFocusAround(failure);
      expect(screen.getByLabelText(CODE_LABEL)).toHaveValue('DT00131');
      expect(within(card).getByRole('button', { name: 'Confirm merge' })).toBeEnabled();
      expect(within(card).getByRole('button', { name: 'Not the same party' })).toBeEnabled();
      expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    it('does not say that nothing changed before the suggestion is read again (4a)', async () => {
      handleCommand('confirm', {
        answer: () => {
          server.use(
            http.get('*/partner-merge-suggestions/pms-1', refusal(EApiErrorCode.Internal, 500)),
          );
          return refusal(EApiErrorCode.Internal, 500)();
        },
      });
      const { queryClient } = await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const card = getCard('Confirm');
      expect(await within(card).findByRole('alert')).toHaveTextContent(UNEXPECTED);
      expect(screen.queryByText(/nothing changed/)).not.toBeInTheDocument();

      answerSuggestion(partnerMergeSuggestionFixture);
      await act(async () => queryClient.refetchQueries({ type: 'active' }));
      await waitFor(() =>
        expect(within(card).getByRole('alert')).toHaveTextContent(/nothing changed/),
      );
    });

    it('tells the failure at once, but goes by no reading older than it (4a)', async () => {
      const merge = createGate();
      const reading = createGate();
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.Internal, 500),
        gate: merge.promise,
        after: partnerMergeSuggestionFixture,
        reading: reading.promise,
      });
      const { queryClient } = await openSuggestion('pms-1', 'en');
      await confirmWith('DT00131');
      expect(await screen.findByRole('button', { name: 'Merging…' })).toBeDisabled();
      await act(async () => queryClient.refetchQueries({ type: 'active' }));
      await passMillisecond();

      merge.open();

      const card = getCard('Confirm');
      expect(await within(card).findByRole('alert')).toHaveTextContent(UNEXPECTED);
      expect(within(card).getByRole('button', { name: 'Confirm merge' })).toBeEnabled();
      reading.open();
      await waitFor(() =>
        expect(within(card).getByRole('alert')).toHaveTextContent(NOTHING_CHANGED),
      );
    });

    it('tells a merge that went through all the same as any other, MISA included', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.Internal, 500),
        after: byViewer(mergedByOthers),
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const outcome = await screen.findByRole('status');
      expect(outcome).toHaveTextContent('Merged DT00131 into DT00125, moved 0 unposted vouchers');
      expect(within(outcome).getByText(MISA_REMINDER)).toBeInTheDocument();
      await waitFor(() => expect(outcome).toHaveFocus());
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('leaves the reminder of MISA to who merged the pair while the merge broke down', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.Internal, 500),
        after: mergedByOthers,
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      expect(await screen.findByRole('status')).toHaveTextContent('Merged DT00131 into DT00125');
      expect(screen.queryByText(MISA_REMINDER)).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('drops why the merge failed once the card refuses the code typed itself (3c)', async () => {
      handleCommand('confirm', { answer: refusal(EApiErrorCode.Internal, 500) });
      await openSuggestion('pms-1', 'en');
      await confirmWith('DT00131');
      expect(await screen.findByText(/^The merge failed/)).toBeInTheDocument();

      await userEvent.clear(screen.getByLabelText(CODE_LABEL));
      await confirmWith('DT00130');

      expect(await screen.findByText(/^This is not the code/)).toBeInTheDocument();
      expect(screen.queryByText(/^The merge failed/)).not.toBeInTheDocument();
    });

    it.each([
      {
        answer: () => new HttpResponse(null, { status: 504 }),
        text: 'The server took too long to answer. Your action may have gone through: check before you try again.',
        on: 'a timeout',
      },
      // A 2xx in a shape the page does not know: the merge may have gone through too.
      { answer: () => HttpResponse.json({}), text: UNEXPECTED, on: 'an answer of the wrong shape' },
    ])('does not say nothing changed on $on', async ({ answer, text }) => {
      handleCommand('confirm', { answer });
      const { queryClient } = await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const failure = await within(getCard('Confirm')).findByRole('alert');
      await waitFor(() => expect(queryClient.isFetching()).toBe(0));
      expect(failure).toHaveTextContent(text);
      expect(screen.queryByText(/nothing changed/)).not.toBeInTheDocument();
    });

    it('moves the failure to the page, focused, when someone else decided first (409)', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.PartnerMergeSuggestionDecided, 409),
        after: mergedByOthers,
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      expect(await screen.findByText('Confirmed')).toBeInTheDocument();
      const failure = screen.getByRole('alert');
      expect(failure).toHaveTextContent(DECIDED_BY_OTHERS);
      expectFocusAround(failure);
      expect(screen.getByRole('status')).toHaveTextContent(
        'Merged DT00131 into DT00125, moved 0 unposted vouchers',
      );
      // The merge of someone else: the GET lists Hoàn Long, the reminder is theirs.
      expect(screen.queryByText(/Remember to merge them in the MISA/)).not.toBeInTheDocument();
      expect(screen.queryByRole('region', { name: 'Confirm' })).not.toBeInTheDocument();
    });

    it('moves a 403 to the page, which reads as for someone who cannot decide', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.PermissionDenied, 403),
        after: partnerMergeSuggestionSeenByOtherFixture,
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      await waitFor(() =>
        expect(screen.queryByRole('region', { name: 'Confirm' })).not.toBeInTheDocument(),
      );
      const failure = screen.getByRole('alert');
      expect(failure).toHaveTextContent(
        'You do not have permission to do this. Contact your administrator',
      );
      expectFocusAround(failure);
      expect(screen.queryByRole('button', { name: 'Confirm merge' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Not the same party' })).not.toBeInTheDocument();
      expect(screen.getByText('Pending')).toBeInTheDocument();
    });

    it('shows why the system closed the suggestion after PARTNER_MERGED (QT-13.6 b)', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.PartnerMerged, 409),
        after: { ...partnerMergeSuggestionClosedBySystemFixture, id: 'pms-1' },
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const outcome = await screen.findByRole('status');
      expect(screen.getByRole('alert')).toHaveTextContent(CHANGED_BY_OTHERS);
      expect(outcome).toHaveTextContent('The partner was merged into DT00125');
      expect(
        within(outcome).getByRole('link', { name: 'Open DT00125 Công ty TNHH Vật tư Minh An' }),
      ).toHaveAttribute('href', '/catalogs/partners/pt-125');
      expect(screen.getByText('Rejected')).toBeInTheDocument();
    });

    it('asks for the code read again when the server finds the code typed wrong (3c)', async () => {
      const { first } = partnerMergeSuggestionFixture;
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.PartnerMergeCodeMismatch, 400),
        after: {
          ...partnerMergeSuggestionFixture,
          first: { ...first, partner: { ...first.partner, code: 'DT00199' } },
        },
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const failure = await within(getCard('Confirm')).findByRole('alert');
      await waitFor(() =>
        expect(failure).toHaveTextContent(
          'This is not the code of the partner being merged. Type DT00199',
        ),
      );
      expect(screen.getByLabelText(CODE_LABEL)).toHaveValue('');
    });

    it.each([
      EApiErrorCode.PartnerMergeCodeMismatch,
      EApiErrorCode.PartnerMergeVerificationRequired,
    ])('says that the pair changed after %s, until the card shows how (3b, 3c)', async (code) => {
      handleCommand('confirm', {
        answer: refusal(code, 400),
        after: partnerMergeSuggestionFixture,
        reading: createGate().promise,
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      expect(await within(getCard('Confirm')).findByRole('alert')).toHaveTextContent(
        CHANGED_BY_OTHERS,
      );
    });

    it('asks for the verification note when the server finds the identities differ (3b)', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.PartnerMergeVerificationRequired, 400),
        after: {
          ...partnerMergeSuggestionFixture,
          identityMismatches: [EPartnerIdentityField.TaxCode],
        },
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const card = getCard('Confirm');
      expect(await within(card).findByLabelText('Verification note')).toBeInTheDocument();
      expect(within(card).getByRole('alert')).toHaveTextContent(
        'Enter a verification note before merging',
      );
    });

    it('locks the merge when the server finds the pair differs in group company (2c)', async () => {
      handleCommand('confirm', {
        answer: refusal(EApiErrorCode.PartnerMergeBlocked, 409),
        after: { ...partnerMergeSuggestionFixture, isBlockedByInternalCompany: true },
      });
      await openSuggestion('pms-1', 'en');

      await confirmWith('DT00131');

      const card = getCard('Confirm');
      expect(await within(card).findByRole('alert')).toHaveTextContent(
        'The two partners differ in Group company or Matching legal entity, so they cannot be merged. Make them the same before merging',
      );
      await waitFor(() =>
        expect(within(card).getByRole('button', { name: 'Confirm merge' })).toBeDisabled(),
      );
    });

    it('sends one merge on a double click, saying it is on its way', async () => {
      const gate = createGate();
      const bodies = handleCommand('confirm', { gate: gate.promise });
      const { router } = await openSuggestion('pms-1', 'en');
      await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00131');

      await userEvent.setup().dblClick(screen.getByRole('button', { name: 'Confirm merge' }));

      expect(await screen.findByRole('button', { name: 'Merging…' })).toBeDisabled();
      expect(screen.getByRole('button', { name: 'Not the same party' })).toBeDisabled();
      gate.open();
      await expectLedTo(router, 'pt-125');
      expect(bodies).toHaveLength(1);
    });

    it('holds the partner kept while the merge is on its way, and keeps the code typed', async () => {
      const gate = createGate();
      const bodies = handleCommand('confirm', {
        answer: refusal(EApiErrorCode.Internal, 500),
        gate: gate.promise,
      });
      await openSuggestion('pms-1', 'en');
      await confirmWith('DT00131');
      expect(await screen.findByRole('button', { name: 'Merging…' })).toBeDisabled();
      const minhAn = getCard('DT00131 Cty Minh An');
      const vatTu = getCard('DT00125 Công ty TNHH Vật tư Minh An');
      expect(within(minhAn).getByRole('radio')).toBeDisabled();
      expect(within(vatTu).getByRole('radio')).toBeDisabled();

      await userEvent.click(within(minhAn).getByText('Keep this partner'));

      // The page still tells of the merge sent: DT00131 into DT00125.
      expect(within(vatTu).getByRole('radio')).toBeChecked();
      expect(
        getValueOf(getCard('When the merge is confirmed'), 'Other names added to DT00125'),
      ).toBe('Cty Minh An');
      expect(screen.getByLabelText(CODE_LABEL)).toHaveValue('DT00131');
      gate.open();
      const failure = await within(getCard('Confirm')).findByRole('alert');
      await waitFor(() => expect(failure).toHaveTextContent(NOTHING_CHANGED));
      expect(screen.getByLabelText(CODE_LABEL)).toHaveValue('DT00131');
      expect(within(minhAn).getByRole('radio')).toBeEnabled();
      expect(bodies).toStrictEqual([{ keepPartnerId: 'pt-125', typedCode: 'DT00131' }]);
    });
  });

  describe('rejecting the suggestion (P0-T10.6)', () => {
    beforeAll(stubModalDialogs);

    const isDialogOpen = (): boolean => document.querySelector('dialog[open]') !== null;

    /** On pms-1: a rejection fails after its dialog closed, and the card says why. */
    const failRejectionAfterClosing = async (): Promise<TRouter> => {
      const gate = createGate();
      handleCommand('reject', { answer: refusal(EApiErrorCode.Internal, 500), gate: gate.promise });
      const { router } = await openSuggestion('pms-1', 'en');
      await rejectWith('Two companies, one trading name');
      await userEvent.click(screen.getByRole('button', { name: 'No' }));
      gate.open();
      expect(await within(getCard('Confirm')).findByRole('alert')).toHaveTextContent(UNEXPECTED);
      return router;
    };

    it('rejects with a reason, says so and goes back to the list (UC 4.9 3a, P0-T10-S2)', async () => {
      const bodies = handleCommand('reject');
      const { router } = await openSuggestion('pms-1', 'en');

      await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));
      expect(isDialogOpen()).toBe(true);
      await userEvent.type(
        screen.getByLabelText('Reason'),
        'Hai công ty khác nhau, trùng tên giao dịch',
      );
      await userEvent.click(screen.getByRole('button', { name: REJECT }));

      expect(await screen.findByText(REJECTED)).toBeVisible();
      await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTIONS_PATH));
      expect(isDialogOpen()).toBe(false);
      expect(bodies).toStrictEqual([{ reason: 'Hai công ty khác nhau, trùng tên giao dịch' }]);
    });

    it('saves nothing without a reason, nor with spaces only (3a)', async () => {
      const bodies = handleCommand('reject');
      await openSuggestion('pms-1', 'en');

      await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));
      await userEvent.click(screen.getByRole('button', { name: REJECT }));
      expect(await screen.findByText('Reason is missing. Enter Reason')).toBeInTheDocument();
      // Again from an empty dialog: the error of the first try is gone with it.
      await userEvent.click(screen.getByRole('button', { name: 'No' }));
      await rejectWith('   ');

      expect(await screen.findByText('Reason is missing. Enter Reason')).toBeInTheDocument();
      expect(isDialogOpen()).toBe(true);
      expect(bodies).toHaveLength(0);
    });

    it('does not show a failure again once the dialog that showed it closed', async () => {
      handleCommand('reject', { answer: refusal(EApiErrorCode.Internal, 500) });
      await openSuggestion('pms-1', 'en');

      await rejectWith('Two companies, one trading name');

      const dialog = screen.getByRole('dialog', { name: REJECT_DIALOG });
      const failure = await within(dialog).findByRole('alert');
      expect(failure).toHaveTextContent(UNEXPECTED);
      expectFocusAround(failure);
      // Told once, where it happened: the card behind the dialog does not say it too.
      expect(within(getCard('Confirm')).queryByRole('alert')).not.toBeInTheDocument();
      await userEvent.click(within(dialog).getByRole('button', { name: 'No' }));
      expect(screen.queryByText(UNEXPECTED)).not.toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));
      expect(
        within(screen.getByRole('dialog', { name: REJECT_DIALOG })).queryByRole('alert'),
      ).not.toBeInTheDocument();
    });

    it('gives the code to look a failure up by (MSG-CHUNG-33)', async () => {
      handleCommand('reject', {
        answer: () =>
          HttpResponse.json(
            { code: EApiErrorCode.Internal, message: 'Boom', requestId: 'req-4f2a' },
            { status: 500 },
          ),
      });
      await openSuggestion('pms-1');

      await userEvent.click(screen.getByRole('button', { name: 'Không phải một đối tượng' }));
      await userEvent.type(screen.getByLabelText('Lý do'), 'Hai công ty khác nhau');
      await userEvent.click(screen.getByRole('button', { name: 'Từ chối đề xuất' }));

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên',
      );
    });

    it('shows in the card, focused, why a rejection failed after the dialog closed', async () => {
      const gate = createGate();
      handleCommand('reject', { answer: refusal(EApiErrorCode.Internal, 500), gate: gate.promise });
      await openSuggestion('pms-1', 'en');

      await rejectWith('Two companies, one trading name');
      await userEvent.click(screen.getByRole('button', { name: 'No' }));

      const card = getCard('Confirm');
      expect(within(card).getByRole('button', { name: 'Confirm merge' })).toBeDisabled();
      expect(within(card).getByRole('button', { name: 'Not the same party' })).toBeDisabled();
      gate.open();
      const failure = await within(card).findByRole('alert');
      expect(failure).toHaveTextContent(UNEXPECTED);
      expectFocusAround(failure);
      expect(within(card).getByRole('button', { name: 'Confirm merge' })).toBeEnabled();
      expect(within(card).getByRole('button', { name: 'Not the same party' })).toBeEnabled();
    });

    it('opens the dialog afresh after a rejection that failed once it closed', async () => {
      await failRejectionAfterClosing();

      await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));

      // The card told the failure: the new try starts without it, in the dialog or anywhere else.
      const dialog = screen.getByRole('dialog', { name: REJECT_DIALOG });
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
      expect(screen.queryByText(UNEXPECTED)).not.toBeInTheDocument();
    });

    it('drops a rejection that failed once it closed when the merge goes through', async () => {
      const router = await failRejectionAfterClosing();

      await confirmWith('DT00131');

      await expectLedTo(router, 'pt-125');
      expect(screen.getByRole('status')).toHaveTextContent('Merged DT00131 into DT00125');
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('goes back to the list too when the dialog closed before the rejection went through', async () => {
      const gate = createGate();
      handleCommand('reject', { gate: gate.promise });
      const { router } = await openSuggestion('pms-1', 'en');

      await rejectWith('Two companies, one trading name');
      await userEvent.click(screen.getByRole('button', { name: 'No' }));
      expect(router.state.location.pathname).toBe(`${SUGGESTIONS_PATH}/pms-1`);
      gate.open();

      expect(await screen.findByText(REJECTED)).toBeVisible();
      await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTIONS_PATH));
    });

    it('drops a merge that failed once the suggestion is rejected', async () => {
      const gate = createGate();
      handleCommand('confirm', { answer: refusal(EApiErrorCode.Internal, 500) });
      handleCommand('reject', { gate: gate.promise });
      await openSuggestion('pms-1', 'en');
      await confirmWith('DT00131');
      expect(await screen.findByText(NOTHING_CHANGED)).toBeInTheDocument();

      await rejectWith('Two companies, one trading name');

      // Gone as the rejection is sent, not only with the page.
      await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
      expect(getCard('Confirm')).toBeInTheDocument();
      gate.open();
      expect(await screen.findByText(REJECTED)).toBeVisible();
    });

    it('shows the suggestion rejected, with no failure, when that went through all the same', async () => {
      handleCommand('reject', {
        answer: refusal(EApiErrorCode.Internal, 500),
        after: byViewer({ ...partnerMergeSuggestionRejectedFixture, id: 'pms-1' }),
      });
      await openSuggestion('pms-1', 'en');

      await rejectWith('Two companies, one trading name');

      expect(await screen.findByText('Rejected')).toBeInTheDocument();
      expect(isDialogOpen()).toBe(false);
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('closes the dialog and moves a 409 to the page, focused', async () => {
      handleCommand('reject', {
        answer: refusal(EApiErrorCode.PartnerMergeSuggestionDecided, 409),
        after: mergedByOthers,
      });
      await openSuggestion('pms-1', 'en');

      await rejectWith('Two companies, one trading name');

      expect(await screen.findByText('Confirmed')).toBeInTheDocument();
      expect(isDialogOpen()).toBe(false);
      const failure = screen.getByRole('alert');
      expect(failure).toHaveTextContent(DECIDED_BY_OTHERS);
      expectFocusAround(failure);
    });

    it('does not open the dialog again by itself when the card comes back', async () => {
      handleCommand('reject', {
        answer: refusal(EApiErrorCode.PermissionDenied, 403),
        after: partnerMergeSuggestionSeenByOtherFixture,
      });
      const { queryClient } = await openSuggestion('pms-1', 'en');
      await rejectWith('Two companies, one trading name');
      await waitFor(() => expect(isDialogOpen()).toBe(false));
      expect(screen.getByRole('alert')).toHaveTextContent(
        'You do not have permission to do this. Contact your administrator',
      );
      // The role is given back meanwhile: the page reads the suggestion again.
      answerSuggestion(partnerMergeSuggestionFixture);

      await act(async () => {
        await queryClient.invalidateQueries();
      });

      expect(await screen.findByRole('region', { name: 'Confirm' })).toBeInTheDocument();
      expect(isDialogOpen()).toBe(false);
    });

    it('saves one rejection on a double click, saying it is on its way', async () => {
      const gate = createGate();
      const bodies = handleCommand('reject', { gate: gate.promise });
      await openSuggestion('pms-1', 'en');
      await userEvent.click(screen.getByRole('button', { name: 'Not the same party' }));
      await userEvent.type(screen.getByLabelText('Reason'), 'Two companies, one trading name');

      await userEvent.setup().dblClick(screen.getByRole('button', { name: REJECT }));

      expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
      gate.open();
      expect(await screen.findByText(REJECTED)).toBeInTheDocument();
      expect(bodies).toHaveLength(1);
    });

    it('opens no dialog on a click right after the merge is sent', async () => {
      const gate = createGate();
      const bodies = handleCommand('confirm', { gate: gate.promise });
      const { router } = await openSuggestion('pms-1', 'en');
      await userEvent.type(screen.getByLabelText(CODE_LABEL), 'DT00131');

      // The second click lands before the page learns that the merge is on its way, while "Not the
      // same party" is still free.
      await userEvent.setup().pointer([
        { keys: '[MouseLeft]', target: screen.getByRole('button', { name: 'Confirm merge' }) },
        { keys: '[MouseLeft]', target: screen.getByRole('button', { name: 'Not the same party' }) },
      ]);

      expect(await screen.findByRole('button', { name: 'Merging…' })).toBeDisabled();
      expect(isDialogOpen()).toBe(false);
      gate.open();
      await expectLedTo(router, 'pt-125');
      expect(bodies).toHaveLength(1);
    });
  });

  describe('opened by "Thêm đề xuất" for a pair already waiting (S2-T8, UC 4.9 1d)', () => {
    const EXISTING = { mergeSuggestionNotice: 'existing' };
    const EXISTING_TO_DECIDE = 'Cặp này đã có đề xuất gộp đang chờ xác nhận. Hãy xử lý đề xuất đó';
    const EXISTING_TO_WAIT =
      'Cặp này đã có đề xuất gộp đang chờ kế toán xác nhận. Hãy chờ kế toán xử lý';

    /**
     * The compare page as the dialog "Đề xuất gộp" opens it, from the page of DT00131: the
     * router carries what the dialog found out.
     */
    const openFromSuggestDialog = async (id: string, state: unknown) => {
      const result = renderWithProviders(
        <Routes>
          <Route element={<p>DT00131 Cty Minh An</p>} path="catalogs/partners/:id" />
          <Route
            element={<PartnerMergeSuggestionPage />}
            path="catalogs/partners/merge-suggestions/:suggestionId"
          />
        </Routes>,
        { route: '/catalogs/partners/pt-131', locale: 'vi', errorElement: <RouteError /> },
      );
      await act(async () => {
        await result.router.navigate(`${SUGGESTIONS_PATH}/${id}`, { state });
      });
      await waitFor(() => expect(screen.getAllByText(BALANCE_AT_HOAN_LONG.vi)).toHaveLength(2));
      return result;
    };

    it('tells an accountant to decide on the suggestion that was waiting, first', async () => {
      await openFromSuggestDialog('pms-1', EXISTING);

      const [notice] = screen.getAllByRole('status');
      expect(notice?.textContent).toBe(EXISTING_TO_DECIDE);
      expect(screen.queryByText(EXISTING_TO_WAIT)).not.toBeInTheDocument();
      expect(screen.getByRole('region', { name: 'Xác nhận' })).toBeInTheDocument();
    });

    it('tells someone who cannot decide that it waits for an accountant, above S3', async () => {
      answerSuggestion(partnerMergeSuggestionSeenByOtherFixture);
      await openFromSuggestDialog('pms-1', EXISTING);

      const [notice, waiting, ...others] = screen.getAllByRole('status');
      expect(notice?.textContent).toBe(EXISTING_TO_WAIT);
      expect(waiting).toHaveTextContent('Đề xuất đang chờ kế toán xác nhận');
      expect(others).toEqual([]);
      expect(screen.queryByText(EXISTING_TO_DECIDE)).not.toBeInTheDocument();
    });

    it.each([
      ['a suggestion made just now', null],
      ['another state', { mergeSuggestionNotice: 'created' }],
    ])('says nothing of it for %s', async (_case, state) => {
      await openFromSuggestDialog('pms-1', state);

      expect(screen.queryByText(EXISTING_TO_DECIDE)).not.toBeInTheDocument();
      expect(screen.queryByText(EXISTING_TO_WAIT)).not.toBeInTheDocument();
    });

    it('says nothing of it once the suggestion is decided', async () => {
      await openFromSuggestDialog('pms-4', EXISTING);

      expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();
      expect(screen.queryByText(EXISTING_TO_DECIDE)).not.toBeInTheDocument();
      expect(screen.queryByText(EXISTING_TO_WAIT)).not.toBeInTheDocument();
    });
  });
});
