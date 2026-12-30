import { readFileSync } from 'node:fs';
import path from 'node:path';

import { useState } from 'react';

import { EApiErrorCode } from '@finny/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  partnerMergeSuggestionFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
  stubModalDialogs,
  walkInPartnerFixture,
} from '@/test-utils';

import { partnerKeys, partnerMergeSuggestionKeys } from '../queries';
import pickerStyles from './partner-merge-picker.module.css';
import { PartnerMergeSuggestDialog } from './partner-merge-suggest-dialog';

import type { IPartner, IPartnerMergeSuggestion } from '@finny/shared';

import type { TLocale } from '@/i18n';
import type { IPaginatedResponse } from '@/lib';

/** The partner of the page, DT00131 "Cty Minh An": the first of the pair. */
const first = partnerMergeSuggestionFixture.first.partner;
/** DT00125 "Công ty TNHH Vật tư Minh An", a supplier with the same tax code. */
const second = partnerMergeSuggestionFixture.second.partner;
/** A third partner the search finds, to pick another pair. */
const third: IPartner = { ...second, id: 'pt-128', code: 'DT00128', name: 'Minh An Hà Nội' };

const SUGGESTION_PATH = '/catalogs/partners/merge-suggestions/pms-1';

const page = (items: IPartner[]): IPaginatedResponse<IPartner> => ({
  items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: 1 },
});

const renderDialog = (locale: TLocale = 'en') => {
  const onDismiss = vi.fn();
  const result = renderWithProviders(
    <PartnerMergeSuggestDialog onDismiss={onDismiss} partner={first} />,
    { locale },
  );
  return Object.assign(result, { onDismiss });
};

/** The partner page, which closes the dialog on "Cancel". */
const DismissedDialog = () => {
  const [isOpen, setIsOpen] = useState(true);
  if (!isOpen) return null;
  return <PartnerMergeSuggestDialog onDismiss={() => setIsOpen(false)} partner={first} />;
};

/**
 * Answers the searches with the partners `find` gives for the text searched (none: no text), and
 * keeps the query of each one as it comes: a `find` that waits holds the answer.
 */
const answerSearch = (
  find: (q: string | null) => IPartner[] | Promise<IPartner[]> = () => [second, first],
): URLSearchParams[] => {
  const searches: URLSearchParams[] = [];
  server.use(
    http.get('*/partners', async ({ request }) => {
      const params = new URL(request.url).searchParams;
      searches.push(params);
      return HttpResponse.json(page(await find(params.get('q'))));
    }),
  );
  return searches;
};

const created = () =>
  HttpResponse.json(
    { suggestion: partnerMergeSuggestionFixture, isExisting: false },
    { status: 201 },
  );

/** Takes over the creation of a suggestion: keeps each body sent, and answers with `answer`. */
const handleCreate = (answer: () => Response | Promise<Response> = created): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/partner-merge-suggestions', async ({ request }) => {
      bodies.push(await request.clone().json());
      return answer();
    }),
  );
  return bodies;
};

/** What the corner of the screen says once the suggestion is made (UC 4.9 1a). */
const ADDED =
  'Merge suggestion added for DT00131 and DT00125. An accountant will review and decide';

/** The API refuses with `code`, as its error body says it. */
const refusal = (code: EApiErrorCode, status: number) => () =>
  HttpResponse.json({ code, message: 'Refused' }, { status });

const getField = () => screen.getByRole('combobox');

/** Presses the ▾ of the field, which opens or closes the list as on a Select. */
const pressChevron = async (): Promise<void> => {
  const chevron = getField().parentElement?.querySelector('svg');
  if (!chevron) throw new Error('The field has no ▾');
  await userEvent.click(chevron);
};

/** Searches for `text` in place of what the field shows, then takes the row of `code`. */
const pick = async (code: string, text = 'minh an'): Promise<void> => {
  await userEvent.clear(getField());
  await userEvent.type(getField(), text);
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(code) }));
};

const CARD_DT00125 = 'DT00125 · Công ty TNHH Vật tư Minh An';

beforeAll(() => {
  stubModalDialogs();
  // jsdom has no scrolling: the lookup scrolls its active row into view.
  Element.prototype.scrollIntoView = vi.fn();
});

describe('PartnerMergeSuggestDialog', () => {
  it('asks for the second partner in the words of design 4.9 Bước 2 (S2-T1)', () => {
    renderDialog('vi');

    const dialog = screen.getByRole('dialog', { name: 'Đề xuất gộp DT00131 Cty Minh An' });
    expect(dialog).toHaveAccessibleDescription(
      'Chọn đối tác thứ hai. Đề xuất chờ kế toán xác nhận rồi mới gộp.',
    );
    const field = screen.getByRole('combobox', { name: 'Đối tác thứ hai' });
    expect(field).toHaveAccessibleDescription(
      'Tìm theo mã, mã cũ, tên, tên viết tắt, tên gọi khác, mã số thuế. Đối tác Đã gộp không hiện',
    );
    expect(field).toHaveAttribute('aria-required', 'true');
    expect(screen.getByRole('button', { name: 'Hủy' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Thêm đề xuất' })).toBeEnabled();
    expect(screen.queryByText('Đang chọn')).not.toBeInTheDocument();
  });

  it('searches the server once typing pauses, leaving merged partners out (S2-T2)', async () => {
    const searches = answerSearch();
    renderDialog();
    await waitFor(() => expect(searches).toHaveLength(1));

    await userEvent.type(getField(), 'minh an');

    // The rows of the first search do not answer "minh an": the list waits for its own.
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
    // The partner of the page is offered too: picking it is refused afterwards (1a).
    expect(screen.getByRole('option', { name: /DT00131/ })).toBeInTheDocument();
    // One search once typing pauses, none at each key.
    expect(searches.map((params) => params.get('q'))).toEqual([null, 'minh an']);
    const last = searches.at(-1);
    expect(last?.get('isMerged')).toBe('false');
    expect(last?.get('limit')).toBe('20');
    expect(last?.has('status')).toBe(false);
  });

  it('leaves out "Khách lẻ", which is not merged (1e)', async () => {
    answerSearch(() => [walkInPartnerFixture, second]);
    renderDialog();

    await userEvent.click(getField());

    expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /KHACH-LE/ })).not.toBeInTheDocument();
  });

  it('widens the code column of the list, so that each row shows its whole code', async () => {
    answerSearch();
    renderDialog();

    await userEvent.click(getField());

    const listbox = await screen.findByRole('listbox');
    // jsdom lays nothing out and reads no CSS: the lookup carries the class, the list inside it
    // takes the width from there, and the stylesheet gives the class the width.
    const widthClass = pickerStyles.lookup;
    if (!widthClass) throw new Error('The picker has no class for its lookup');
    const lookup = getField().parentElement;
    expect(lookup).toHaveClass(widthClass);
    expect(lookup).toContainElement(listbox);
    const css = readFileSync(
      path.join(import.meta.dirname, 'partner-merge-picker.module.css'),
      'utf8',
    );
    expect(css).toMatch(/\.lookup\s*\{[^}]*--lookup-code-width\s*:/);
  });

  it('lists what the server found by tax code, though no code or name holds the text', async () => {
    const searches = answerSearch();
    renderDialog();

    await userEvent.type(getField(), '0101234567');

    expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
    expect(searches.at(-1)?.get('q')).toBe('0101234567');
    expect(screen.queryByText('No matching partner. Try other keywords')).not.toBeInTheDocument();
  });

  it('shows the partner picked under the field, its code in the field (S2-T3)', async () => {
    answerSearch();
    renderDialog('vi');

    await pick('DT00125');

    expect(getField()).toHaveValue('DT00125');
    expect(getField()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText(CARD_DT00125)).toBeInTheDocument();
    expect(
      screen.getByText('Mã số thuế 0101234567 · Nhà cung cấp · Đang dùng'),
    ).toBeInTheDocument();
    expect(screen.getByText('Đang chọn')).toBeInTheDocument();
  });

  it('opens on every partner again once one is picked, not on the last search', async () => {
    answerSearch((q) => (q ? [second, first] : [second, first, third]));
    renderDialog();
    await pick('DT00125');

    await userEvent.click(getField());

    expect(await screen.findByRole('option', { name: /DT00128/ })).toBeInTheDocument();
    expect(getField()).toHaveValue('DT00125');
  });

  it('keeps the code of the partner picked in the field, though the list goes on without it', async () => {
    // "minh" finds DT00125, which is not among the first partners by code.
    const searches = answerSearch((q) => (q ? [second, first] : [first]));
    renderDialog();
    await pick('DT00125', 'minh');

    // The list is back to every partner once the pick is made.
    await waitFor(() => expect(searches.at(-1)?.has('q')).toBe(false));

    expect(getField()).toHaveValue('DT00125');
    expect(screen.getByText(CARD_DT00125)).toBeInTheDocument();
  });

  it('refuses the partner of the page as soon as it is picked, and sends nothing (S2-T4, 1a)', async () => {
    const bodies = handleCreate();
    answerSearch();
    renderDialog('vi');

    await pick('DT00131');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hai đối tác trùng nhau. Hãy chọn một đối tác khác',
    );
    expect(getField()).toHaveValue('DT00131');
    expect(getField()).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByText('Đang chọn')).not.toBeInTheDocument();
    const submit = screen.getByRole('button', { name: 'Thêm đề xuất' });
    await userEvent.click(submit);
    await waitFor(() => expect(submit).toBeEnabled());
    expect(bodies).toHaveLength(0);
  });

  it('asks for the second partner before sending anything (S2-T5)', async () => {
    const bodies = handleCreate();
    renderDialog('vi');

    await userEvent.click(screen.getByRole('button', { name: 'Thêm đề xuất' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Chưa chọn Đối tác thứ hai. Hãy chọn Đối tác thứ hai',
    );
    expect(getField()).toHaveAttribute('aria-invalid', 'true');
    expect(getField()).toHaveFocus();
    expect(bodies).toHaveLength(0);
  });

  it('sends the pair, then opens the suggestion it made (S2-T6)', async () => {
    const bodies = handleCreate();
    answerSearch();
    const { router, queryClient } = renderDialog();
    await pick('DT00125');

    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
    expect(bodies).toEqual([{ firstPartnerId: 'pt-131', secondPartnerId: 'pt-125' }]);
    expect(router.state.location.state).toBeNull();
    expect(screen.getByText(ADDED)).toBeVisible();
    expect(queryClient.getQueryData(partnerMergeSuggestionKeys.detail('pms-1'))).toEqual(
      partnerMergeSuggestionFixture,
    );
  });

  it('opens the suggestion already waiting for the pair, telling the page so (S2-T7, 1d)', async () => {
    handleCreate(() =>
      HttpResponse.json({ suggestion: partnerMergeSuggestionFixture, isExisting: true }),
    );
    answerSearch();
    const { router } = renderDialog();
    await pick('DT00125');

    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
    expect(router.state.location.state).toEqual({ mergeSuggestionNotice: 'existing' });
    // Nothing was added: the page it opens says that the pair was waiting already.
    expect(screen.queryByText(ADDED)).not.toBeInTheDocument();
  });

  describe('pressed again after a failure, for a pair that waits by now', () => {
    const DAY_MS = 86_400_000;
    /** The suggestion of the pair, which the user of the session made `ago` milliseconds ago. */
    const mine = (ago = 0): IPartnerMergeSuggestion => ({
      ...partnerMergeSuggestionFixture,
      createdBy: { id: sessionUserFixture.id, name: sessionUserFixture.name },
      createdAt: new Date(Date.now() - ago).toISOString(),
    });
    const lose = () => HttpResponse.error();

    /** The requests end with `answers`, in turn; the one after them finds a suggestion waiting. */
    const failThenFind = (answers: (() => Response)[], find: () => IPartnerMergeSuggestion) => {
      const bodies: unknown[] = handleCreate(() => {
        const answer = answers[bodies.length - 1];
        return answer ? answer() : HttpResponse.json({ suggestion: find(), isExisting: true });
      });
      answerSearch(() => [second, third]);
      return renderDialog().router;
    };
    const pressFor = async (code: string): Promise<void> => {
      await pick(code);
      await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
    };

    it.each([
      ['the connection was lost', lose],
      ['the gateway gave up', () => new HttpResponse(null, { status: 504 })],
      ['the server broke down after it', refusal(EApiErrorCode.Internal, 500)],
    ])(
      'tells of the suggestion the first press made when %s (FIN-01 mục 6 dòng 7)',
      async (_case, answer) => {
        const router = failThenFind([answer], mine);
        await pressFor('DT00125');
        await screen.findByRole('alert');

        await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));

        await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
        expect(router.state.location.state).toBeNull();
        expect(screen.getByText(ADDED)).toBeVisible();
      },
    );

    it('allows for a server whose clock is behind the one of the computer', async () => {
      const router = failThenFind([lose], () => mine(30_000));
      await pressFor('DT00125');
      await screen.findByRole('alert');

      await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));

      await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
      expect(router.state.location.state).toBeNull();
      expect(screen.getByText(ADDED)).toBeVisible();
    });

    it('goes back to the first press whose answer was lost, however long ago', async () => {
      vi.useFakeTimers({ toFake: ['Date'] });
      onTestFinished(() => {
        vi.useRealTimers();
      });
      const made = mine();
      const loseAgain = vi.fn(lose);
      const router = failThenFind([lose, loseAgain], () => made);
      await pressFor('DT00125');
      await screen.findByRole('alert');

      vi.setSystemTime(Date.now() + DAY_MS);
      await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
      await waitFor(() => expect(loseAgain).toHaveBeenCalledOnce());
      await screen.findByRole('alert');
      await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));

      await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
      expect(router.state.location.state).toBeNull();
      expect(screen.getByText(ADDED)).toBeVisible();
    });

    it('remembers each pair whose answer was lost', async () => {
      const router = failThenFind([lose, lose], mine);
      await pressFor('DT00125');
      await screen.findByRole('alert');
      await pressFor('DT00128');
      await screen.findByRole('alert');

      await pressFor('DT00125');

      await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
      expect(router.state.location.state).toBeNull();
      expect(screen.getByText(ADDED)).toBeVisible();
    });

    it.each([
      [
        'someone else made it',
        lose,
        () => ({ ...mine(), createdBy: partnerMergeSuggestionFixture.createdBy }),
        'DT00125',
      ],
      ['the user made it the day before', lose, () => mine(DAY_MS), 'DT00125'],
      ['the first press was refused', refusal(EApiErrorCode.Forbidden, 403), mine, 'DT00125'],
      [
        'the first press was for another pair',
        lose,
        () => ({ ...mine(), second: { ...partnerMergeSuggestionFixture.second, partner: third } }),
        'DT00128',
      ],
    ])('says that it was waiting already when %s (1d)', async (_case, answer, find, nextCode) => {
      const router = failThenFind([answer], find);
      await pressFor('DT00125');
      await screen.findByRole('alert');

      await pressFor(nextCode);

      await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
      expect(router.state.location.state).toEqual({ mergeSuggestionNotice: 'existing' });
      expect(screen.queryByText(/^Merge suggestion added/)).not.toBeInTheDocument();
    });
  });

  it('says why a request failed, keeps the pick, and reads the partners again (S2-T9)', async () => {
    const answers = [
      refusal(EApiErrorCode.PartnerMerged, 409),
      refusal(EApiErrorCode.Forbidden, 403),
      () => new HttpResponse(null, { status: 504 }),
      refusal(EApiErrorCode.PartnerMergeSamePartner, 400),
    ];
    const bodies: unknown[] = handleCreate(async () => {
      const answer = answers[bodies.length - 1] ?? created;
      return answer();
    });
    answerSearch();
    const { router, queryClient } = renderDialog();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    await pick('DT00125');
    /** Sends the pair again, and waits for the failure to say `text`. */
    const sendAndRead = async (text: string): Promise<void> => {
      await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
      await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(text));
    };

    await sendAndRead('Someone else changed this data. Reload the page');
    // A partner of the pair was merged meanwhile: both, and the lists, are read again.
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith({ queryKey: partnerKeys.detail('pt-131') }),
    );
    expect(invalidate).toHaveBeenCalledWith({ queryKey: partnerKeys.detail('pt-125') });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: partnerKeys.lists() });
    await sendAndRead('You do not have permission to do this. Contact your administrator');
    await sendAndRead(
      'The server took too long to answer. Your action may have gone through: check before you try again.',
    );
    // The server refuses one partner twice too (1a).
    await sendAndRead('These are the same partner. Choose another partner');

    expect(bodies).toHaveLength(4);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(CARD_DT00125)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/');
  });

  it('moves the focus to why the request failed as it shows, from the held button', async () => {
    handleCreate(refusal(EApiErrorCode.Forbidden, 403));
    answerSearch();
    renderDialog();
    await pick('DT00125');
    const submit = screen.getByRole('button', { name: 'Add suggestion' });

    await userEvent.click(submit);

    // jsdom leaves the focus on a button it disables: the failure has to take it from there. The
    // frame around the alert takes it, not the alert: a screen reader reads the alert once.
    expect((await screen.findByRole('alert')).parentElement).toHaveFocus();
    expect(submit).not.toHaveFocus();
  });

  it('drops the failure of a pair once another partner is picked', async () => {
    handleCreate(refusal(EApiErrorCode.Forbidden, 403));
    answerSearch(() => [second, first, third]);
    renderDialog();
    await pick('DT00125');
    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );

    await pick('DT00128');

    expect(screen.getByText('DT00128 · Minh An Hà Nội')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('does not bring the failure of a pair back once its partner is picked again', async () => {
    const bodies = handleCreate(refusal(EApiErrorCode.Forbidden, 403));
    answerSearch(() => [second, first, third]);
    renderDialog();
    await pick('DT00125');
    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
    await pick('DT00128');

    await pick('DT00125');

    // A new pick, though of the same pair: nothing is sent for it yet, so no failure tells of it.
    expect(getField()).toHaveValue('DT00125');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(bodies).toHaveLength(1);
  });

  it('keeps the failure when the partner picked is taken again: the pair is the same', async () => {
    handleCreate(refusal(EApiErrorCode.Forbidden, 403));
    answerSearch();
    renderDialog();
    await pick('DT00125');
    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );

    await pick('DT00125');

    expect(getField()).toHaveValue('DT00125');
    expect(screen.getByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
  });

  it('sends the next pair, though a partner was picked while the last one was on its way', async () => {
    const gate = Promise.withResolvers<undefined>();
    const bodies: unknown[] = handleCreate(async () => {
      if (bodies.length === 1) await gate.promise;
      return refusal(EApiErrorCode.Forbidden, 403)();
    });
    answerSearch(() => [second, first, third]);
    renderDialog();
    await pick('DT00125');
    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
    await pick('DT00128');
    gate.resolve(undefined);
    const submit = await screen.findByRole('button', { name: 'Add suggestion' });
    // The pair with DT00125 failed: that tells nothing of the pair with DT00128.
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('DT00128 · Minh An Hà Nội')).toBeInTheDocument();

    await userEvent.click(submit);

    await waitFor(() => expect(bodies).toHaveLength(2));
    expect(bodies[1]).toEqual({ firstPartnerId: 'pt-131', secondPartnerId: 'pt-128' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You do not have permission to do this. Contact your administrator',
    );
  });

  it('sends one request at a time (S2-T10)', async () => {
    const gate = Promise.withResolvers<undefined>();
    const bodies = handleCreate(async () => {
      await gate.promise;
      return created();
    });
    answerSearch();
    const { router } = renderDialog();
    await pick('DT00125');
    const user = userEvent.setup();

    await user.dblClick(screen.getByRole('button', { name: 'Add suggestion' }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    // Enter in the field sends the form itself, past the held button.
    act(() => {
      getField().focus();
    });
    await user.keyboard('{Enter}');

    gate.resolve(undefined);
    await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
    expect(bodies).toHaveLength(1);
  });

  it('lets the user leave while it is sending: told when it is made, and led nowhere (S2-T10)', async () => {
    const gate = Promise.withResolvers<undefined>();
    handleCreate(async () => {
      await gate.promise;
      return created();
    });
    answerSearch();
    const { router } = renderWithProviders(<DismissedDialog />);
    await pick('DT00125');
    await userEvent.click(screen.getByRole('button', { name: 'Add suggestion' }));
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    gate.resolve(undefined);

    expect(await screen.findByText(ADDED)).toBeVisible();
    expect(router.state.location.pathname).toBe('/');
  });

  it('gives the code to look a failure up by (MSG-CHUNG-33)', async () => {
    const boom = { code: EApiErrorCode.Internal, message: 'Boom', requestId: 'req-4f2a' };
    handleCreate(() => HttpResponse.json(boom, { status: 500 }));
    answerSearch();
    renderDialog('vi');
    await pick('DT00125');

    await userEvent.click(screen.getByRole('button', { name: 'Thêm đề xuất' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên',
    );
  });

  it('holds "Add suggestion" from the click itself, while the pick is still checked', async () => {
    const bodies = handleCreate();
    answerSearch();
    const { router } = renderDialog();
    await pick('DT00125');
    const submit = screen.getByRole('button', { name: 'Add suggestion' });

    // Nothing is awaited after the click: the form is still checking the pick, and no request is
    // on its way yet.
    fireEvent.click(submit);

    expect(submit).toBeDisabled();
    await waitFor(() => expect(router.state.location.pathname).toBe(SUGGESTION_PATH));
    expect(bodies).toHaveLength(1);
  });

  it('closes without sending on "Cancel", and on Escape once the list is closed (S2-T11)', async () => {
    const bodies = handleCreate();
    const { onDismiss } = renderDialog();

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(2);
    expect(bodies).toHaveLength(0);
  });

  it('closes the open list on Escape, and the dialog on the next one', async () => {
    const { onDismiss } = renderDialog();
    await userEvent.click(getField());
    expect(getField()).toHaveAttribute('aria-expanded', 'true');

    await userEvent.keyboard('{Escape}');

    expect(getField()).toHaveAttribute('aria-expanded', 'false');
    expect(onDismiss).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('says in the list when the search fails, then when it finds nothing (S2-T12)', async () => {
    let isDown = true;
    server.use(
      http.get('*/partners', () => (isDown ? HttpResponse.error() : HttpResponse.json(page([])))),
    );
    renderDialog();

    await userEvent.click(getField());

    expect(
      await screen.findByText('Could not reach the server. Check your connection and try again.'),
    ).toBeInTheDocument();
    isDown = false;
    await userEvent.type(getField(), 'zzz');
    expect(await screen.findByText('No matching partner. Try other keywords')).toBeInTheDocument();
    expect(
      screen.queryByText('Could not reach the server. Check your connection and try again.'),
    ).not.toBeInTheDocument();
  });

  it('gives the code to look a failed search up by (MSG-CHUNG-33)', async () => {
    const boom = { code: EApiErrorCode.Internal, message: 'Boom', requestId: 'req-4f2a' };
    server.use(http.get('*/partners', () => HttpResponse.json(boom, { status: 500 })));
    renderDialog('vi');

    await userEvent.click(getField());

    expect(
      await screen.findByText(
        'Hệ thống gặp lỗi, mã tra cứu req-4f2a. Hãy thử lại hoặc gửi mã này cho quản trị viên',
      ),
    ).toBeInTheDocument();
  });

  it('says the list is loading until the first search answers', async () => {
    const gate = Promise.withResolvers<undefined>();
    answerSearch(async () => {
      await gate.promise;
      return [second, first];
    });
    renderDialog();

    await userEvent.click(getField());

    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    gate.resolve(undefined);
    expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
  });

  describe('Enter while the search is on its way (S2-T18)', () => {
    it('takes no row the list does not show, and does not send the form', async () => {
      const searches = answerSearch();
      renderDialog();
      await userEvent.type(getField(), 'minh');
      await screen.findByRole('option', { name: /DT00125/ });

      await userEvent.type(getField(), ' an{Enter}');

      expect(screen.getByRole('status')).toHaveTextContent('Loading…');
      // The search ends: by then a form sent would have said the field is empty.
      await waitFor(() => expect(searches.at(-1)?.get('q')).toBe('minh an'));
      expect(getField()).toHaveAttribute('aria-expanded', 'true');
      expect(getField()).toHaveValue('minh an');
      expect(screen.queryByText('Selected')).not.toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('keeps the partner picked, and sends nothing', async () => {
      const bodies = handleCreate();
      const searches = answerSearch();
      renderDialog();
      await pick('DT00125', 'minh');
      await userEvent.clear(getField());

      await userEvent.type(getField(), 'minh an{Enter}');

      expect(getField()).toHaveAttribute('aria-expanded', 'true');
      expect(getField()).toHaveValue('minh an');
      // The search ends: nothing was sent meanwhile.
      await waitFor(() => expect(searches.at(-1)?.get('q')).toBe('minh an'));
      expect(bodies).toHaveLength(0);
      expect(screen.getByText(CARD_DT00125)).toBeInTheDocument();
    });

    it('takes no row of the last search in a field emptied meanwhile', async () => {
      answerSearch();
      renderDialog();
      await userEvent.type(getField(), 'minh');
      await screen.findByRole('option', { name: /DT00125/ });

      // In one go: user-event yields between two steps, and a run slow enough to let the pause in
      // typing end meanwhile would bring back the rows of every partner, for Enter to take one.
      fireEvent.change(getField(), { target: { value: '' } });
      fireEvent.keyDown(getField(), { key: 'Enter' });

      expect(getField()).toHaveAttribute('aria-expanded', 'true');
      expect(getField()).toHaveValue('');
      expect(screen.queryByText('Selected')).not.toBeInTheDocument();
    });

    it('shows no row of the last search once the next one is sent, and takes none', async () => {
      const gate = Promise.withResolvers<undefined>();
      const searches = answerSearch(async (q) => {
        if (q === 'minh an') await gate.promise;
        return [second, first];
      });
      renderDialog();
      await userEvent.type(getField(), 'minh');
      await screen.findByRole('option', { name: /DT00125/ });
      await userEvent.type(getField(), ' an');
      // Typing has paused: the search for "minh an" is on its way, the rows of "minh" kept meanwhile.
      await waitFor(() => expect(searches.at(-1)?.get('q')).toBe('minh an'));
      expect(screen.getByRole('status')).toHaveTextContent('Loading…');
      expect(screen.queryByRole('option')).not.toBeInTheDocument();

      await userEvent.keyboard('{Enter}');

      expect(getField()).toHaveAttribute('aria-expanded', 'true');
      expect(getField()).toHaveValue('minh an');
      gate.resolve(undefined);
      expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
      expect(screen.queryByText('Selected')).not.toBeInTheDocument();
    });
  });

  it('forgets what was typed once the field is left (S2-T19)', async () => {
    const searches = answerSearch((q) => (q === 'zzz' ? [] : [second, first]));
    renderDialog();
    await userEvent.type(getField(), 'zzz');
    expect(await screen.findByText('No matching partner. Try other keywords')).toBeInTheDocument();
    await userEvent.tab();

    await userEvent.click(getField());

    expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
    expect(screen.queryByText('No matching partner. Try other keywords')).not.toBeInTheDocument();
    await waitFor(() => expect(searches.at(-1)?.has('q')).toBe(false));
  });

  it.each([
    { way: 'Escape', close: async () => userEvent.keyboard('{Escape}') },
    { way: 'a press on the ▾', close: pressChevron },
  ])(
    'forgets what was typed once $way closes the list, the field still focused',
    async ({ close }) => {
      const searches = answerSearch((q) => (q === 'zzz' ? [] : [second, first]));
      renderDialog();
      await userEvent.type(getField(), 'zzz');
      expect(
        await screen.findByText('No matching partner. Try other keywords'),
      ).toBeInTheDocument();
      await close();
      expect(getField()).toHaveAttribute('aria-expanded', 'false');
      expect(getField()).toHaveFocus();

      await userEvent.click(getField());

      expect(await screen.findByRole('option', { name: /DT00125/ })).toBeInTheDocument();
      expect(screen.queryByText('No matching partner. Try other keywords')).not.toBeInTheDocument();
      await waitFor(() => expect(searches.at(-1)?.has('q')).toBe(false));
    },
  );
});
