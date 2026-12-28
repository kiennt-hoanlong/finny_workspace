import { EApiErrorCode, ECompanyRole } from '@finny/shared';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import {
  composeHistoryPage,
  renderWithProviders,
  roleMatrixPageFixture,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { RoleActions } from './role-actions';

import type { IRoleSummary, IUpdateRoleInput } from '@finny/shared';

const ACCOUNTANT = roleMatrixPageFixture.roles.find(
  ({ role }) => role === ECompanyRole.Accountant,
) as IRoleSummary;

/** What the form of `ACCOUNTANT` opens on, sent back with every save (E75). */
const READ = { name: 'Kế toán', description: 'Người làm kế toán' };

const renderActions = (canEdit = true, locale: 'vi' | 'en' = 'vi') => {
  const saved: string[] = [];
  renderWithProviders(
    <RoleActions canEdit={canEdit} onSaved={(name) => saved.push(name)} summary={ACCOUNTANT} />,
    { locale },
  );
  return saved;
};

/** Answers `PATCH /roles/:role` and keeps what every call sent. */
const answerSave = (respond: () => Response | Promise<Response>): IUpdateRoleInput[] => {
  const sent: IUpdateRoleInput[] = [];
  server.use(
    http.patch('*/api/backend/roles/:role', async ({ request }) => {
      sent.push((await request.json()) as IUpdateRoleInput);
      return respond();
    }),
  );
  return sent;
};
const accept = () => new HttpResponse(null, { status: 204 });
const refuse =
  (code: EApiErrorCode, mentions: string[] = [], status = 409) =>
  () =>
    HttpResponse.json({ code, mentions }, { status });

const openEdit = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Sửa' }));
  return within(await screen.findByRole('dialog', { name: 'Sửa vai trò Kế toán' }));
};
const nameBox = () => screen.getByRole('textbox', { name: 'Tên vai trò' });
const noteBox = () => screen.getByRole('textbox', { name: 'Mô tả' });
const press = async (name: string) => userEvent.click(screen.getByRole('button', { name }));
const retype = async (box: HTMLElement, text: string) => {
  await userEvent.clear(box);
  if (text !== '') await userEvent.type(box, text);
};

describe('RoleActions', () => {
  beforeEach(stubModalDialogs);

  describe('editing (FIN-01 UC 4.11, role edit flow; Figma 1475:273802)', () => {
    it('opens on the name and the description, saves both, closes and says which role (H46)', async () => {
      const sent = answerSave(accept);
      const saved = renderActions();
      await openEdit();
      expect(nameBox()).toHaveValue('Kế toán');
      expect(noteBox()).toHaveValue('Người làm kế toán');

      await retype(nameBox(), '  Kế toán viên ');
      await retype(noteBox(), 'Người ghi sổ');
      await press('Lưu');

      await waitFor(() => expect(saved).toEqual(['Kế toán viên']));
      expect(sent).toEqual([{ name: 'Kế toán viên', description: 'Người ghi sổ', expected: READ }]);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('takes an empty description, and a save that changes nothing (E69, E72)', async () => {
      const sent = answerSave(accept);
      const saved = renderActions();
      await openEdit();
      await press('Lưu');
      await waitFor(() => expect(saved).toHaveLength(1));

      await openEdit();
      await retype(noteBox(), '');
      await press('Lưu');

      await waitFor(() => expect(saved).toHaveLength(2));
      expect(sent).toEqual([
        { name: 'Kế toán', description: 'Người làm kế toán', expected: READ },
        { name: 'Kế toán', description: null, expected: READ },
      ]);
    });

    it.each(['', '   '])(
      'asks for the name when it is "%s", sending nothing (S1a, R33)',
      async (name) => {
        const sent = answerSave(accept);
        renderActions();
        const dialog = await openEdit();
        await retype(nameBox(), name);
        await press('Lưu');

        expect(await dialog.findByRole('alert')).toHaveTextContent(
          'Chưa nhập Tên vai trò. Hãy nhập tên vai trò',
        );
        expect(nameBox()).toHaveAttribute('aria-invalid', 'true');
        expect(sent).toEqual([]);
      },
    );

    it.each([
      [
        'of another role (S1b, R34)',
        EApiErrorCode.RoleNameTaken,
        'Kế toán trưởng',
        'Tên vai trò đã được dùng cho vai trò Kế toán trưởng. Hãy chọn tên khác',
      ],
      [
        'of a menu item (S1b, R35)',
        EApiErrorCode.RoleNameIsMenuName,
        'Nhân viên',
        'Tên này trùng tên màn hình Nhân viên. Hãy chọn tên khác',
      ],
    ])(
      'says whose name it is under the box when it is the name %s',
      async (_case, code, mention, text) => {
        answerSave(refuse(code, [mention]));
        const saved = renderActions();
        const dialog = await openEdit();
        await retype(nameBox(), 'Tên đã có');
        await press('Lưu');

        expect(await dialog.findByRole('alert')).toHaveTextContent(text);
        expect(nameBox()).toHaveAttribute('aria-invalid', 'true');
        expect(nameBox()).toHaveValue('Tên đã có');
        expect(saved).toEqual([]);
      },
    );

    it('takes the refusal of a name away as soon as the name changes', async () => {
      const sent = answerSave(refuse(EApiErrorCode.RoleNameTaken, ['Thủ quỹ']));
      renderActions();
      const dialog = await openEdit();
      await retype(nameBox(), 'Thủ quỹ');
      await press('Lưu');
      expect(await dialog.findByRole('alert')).toBeInTheDocument();

      await userEvent.type(noteBox(), ' x');
      expect(dialog.getByRole('alert')).toBeInTheDocument();
      await userEvent.type(nameBox(), ' 2');

      expect(dialog.queryByRole('alert')).not.toBeInTheDocument();
      expect(nameBox()).toHaveAttribute('aria-invalid', 'false');
      expect(nameBox()).toHaveValue('Thủ quỹ 2');
      expect(sent).toHaveLength(1);
    });

    it.each([
      [
        'someone else (MSG-CHUNG-02)',
        EApiErrorCode.RoleDetailsChanged,
        ['Kế toán', 'Trần Đức Toàn', 'Quản trị', '2027-01-12T03:05:00.000Z'],
        'Vai trò Kế toán đã được Trần Đức Toàn, Quản trị, đổi lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ],
      [
        'the same person in another tab (MSG-CHUNG-03)',
        EApiErrorCode.RoleDetailsChangedByYou,
        ['Kế toán', '2027-01-12T03:05:00.000Z'],
        'Bạn vừa đổi vai trò Kế toán ở thẻ trình duyệt khác lúc 10:05 12/01/2027. Hãy tải lại trang để xem bản mới nhất',
      ],
      [
        'nobody the log knows',
        EApiErrorCode.RoleDetailsChanged,
        ['Kế toán', '', 'Quản trị', '2027-01-12T03:05:00.000Z'],
        'Dữ liệu đã được người khác thay đổi. Hãy tải lại trang',
      ],
    ])(
      'says that the role was changed since by %s, keeping what was typed (E75)',
      async (_case, code, mentions, text) => {
        answerSave(refuse(code, mentions));
        const saved = renderActions();
        const dialog = await openEdit();
        await retype(nameBox(), 'Kế toán viên');
        await press('Lưu');

        expect(await dialog.findByRole('alert')).toHaveTextContent(text);
        expect(nameBox()).toHaveValue('Kế toán viên');
        expect(saved).toEqual([]);
      },
    );

    it.each([
      [
        'the save broke midway (Z1a, R37)',
        refuse(EApiErrorCode.Internal, [], 500),
        'Lưu vai trò không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
      ],
      [
        'the connection was lost (MSG-CHUNG-34, R38)',
        () => HttpResponse.error(),
        'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
      ],
      [
        'the right to edit is gone',
        refuse(EApiErrorCode.PermissionDenied, [], 403),
        'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
      ],
    ])('keeps what was typed when %s, and sends nothing again', async (_case, respond, text) => {
      const sent = answerSave(respond);
      renderActions();
      const dialog = await openEdit();
      await retype(nameBox(), 'Kế toán viên');
      await press('Lưu');

      expect(await dialog.findByRole('alert')).toHaveTextContent(text);
      expect(nameBox()).toHaveValue('Kế toán viên');
      expect(sent).toHaveLength(1);
    });

    it('sends once when "Lưu" is pressed twice (E78)', async () => {
      const sent = answerSave(async () => {
        await delay(50);
        return accept();
      });
      const saved = renderActions();
      await openEdit();
      await userEvent.dblClick(screen.getByRole('button', { name: 'Lưu' }));

      await waitFor(() => expect(saved).toHaveLength(1));
      expect(sent).toHaveLength(1);
    });

    it('cuts a paste that is too long and says so (E71, E73, MSG-CHUNG-20)', async () => {
      renderActions();
      await openEdit();
      await userEvent.clear(nameBox());
      await userEvent.click(nameBox());
      await userEvent.paste('T'.repeat(150));
      await userEvent.clear(noteBox());
      await userEvent.click(noteBox());
      await userEvent.paste('M'.repeat(600));

      expect(nameBox()).toHaveValue('T'.repeat(100));
      expect(noteBox()).toHaveValue('M'.repeat(500));
      expect(
        screen.getByText('Tên vai trò tối đa 100 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
      ).toBeInTheDocument();
      expect(
        screen.getByText('Mô tả tối đa 500 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
      ).toBeInTheDocument();
    });

    it('asks before dropping what was typed, and closes at once when nothing was (E77)', async () => {
      const sent = answerSave(accept);
      renderActions();
      await openEdit();
      await press('Hủy');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await openEdit();
      await retype(nameBox(), 'Kế toán viên');
      await press('Hủy');
      expect(screen.getByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
      await press('Ở lại');
      expect(nameBox()).toHaveValue('Kế toán viên');

      await press('Hủy');
      await press('Vẫn rời đi');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(sent).toEqual([]);
    });

    it('asks on Esc as on "Hủy", and "Vẫn rời đi" drops what was typed (E77)', async () => {
      const sent = answerSave(accept);
      renderActions();
      await openEdit();
      await retype(nameBox(), 'Kế toán viên');
      await userEvent.keyboard('{Escape}');

      expect(screen.getByText('Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?')).toBeInTheDocument();
      expect(nameBox()).toHaveValue('Kế toán viên');
      await press('Vẫn rời đi');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

      await openEdit();
      expect(nameBox()).toHaveValue('Kế toán');
      expect(sent).toEqual([]);
    });

    it('offers no "Sửa" to someone who may not edit, the history still there (R39, R40)', () => {
      renderActions(false);
      expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Lịch sử thay đổi' })).toBeInTheDocument();
    });
  });

  describe('the change history (FIN-01 UC 4.11 step 7; Figma 1475:288917)', () => {
    const openHistory = async () => {
      await press('Lịch sử thay đổi');
      return within(await screen.findByRole('dialog', { name: 'Lịch sử thay đổi · Kế toán' }));
    };

    it('tells each edit and each cell switched, off or on, and closes on "Đóng" (H49)', async () => {
      renderActions(false);
      const dialog = await openHistory();

      await dialog.findByRole('table');
      const rows = dialog
        .getAllByRole('row')
        .slice(1)
        .map((row) =>
          within(row)
            .getAllByRole('cell')
            .slice(2)
            .map(({ textContent }) => textContent),
        );
      expect(rows).toEqual([
        ['Tạo, Kết nối hệ thống', 'Tắt', 'Bật'],
        ['Xem, Nhật ký và kiểm toán', 'Bật', 'Tắt'],
        ['Đổi mô tả', 'Người làm kế toán', ''],
        ['Đổi tên', 'Kế toán', 'Kế toán viên'],
      ]);

      await press('Đóng');
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('says that a role nobody changed has no change, and is read again when reopened (E79, H52)', async () => {
      let reads = 0;
      server.use(
        http.get('*/api/backend/roles/:role/history', () => {
          reads += 1;
          return HttpResponse.json(composeHistoryPage([]));
        }),
      );
      renderActions();
      const dialog = await openHistory();
      expect(await dialog.findByText('Chưa có thay đổi nào')).toBeInTheDocument();

      await press('Đóng');
      await openHistory();
      await waitFor(() => expect(reads).toBe(2));
    });

    it('narrows to the days chosen (H51)', async () => {
      const queries: string[] = [];
      server.use(
        http.get('*/api/backend/roles/:role/history', ({ request, params }) => {
          queries.push(`${String(params.role)}${new URL(request.url).search}`);
          return HttpResponse.json(composeHistoryPage([]));
        }),
      );
      renderActions();
      const dialog = await openHistory();
      await userEvent.type(dialog.getByRole('textbox', { name: 'Đến ngày' }), '05/01/2027{Enter}');

      await waitFor(() =>
        expect(queries).toEqual([
          'ACCOUNTANT?page=1&limit=20',
          'ACCOUNTANT?page=1&limit=20&to=2027-01-05',
        ]),
      );
    });
  });

  it('reads in English too (E83)', async () => {
    answerSave(refuse(EApiErrorCode.RoleNameTaken, ['Accountant']));
    renderActions(true, 'en');
    await press('Edit');
    await press('Save');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The role name is already used for the role Accountant. Choose another name',
    );
    await press('Cancel');
    await press('Change history');
    expect(await screen.findByRole('cell', { name: 'Create, System connections' })).toBeVisible();
  });

  it.each([
    [
      'a name taken is quoted as it is stored',
      EApiErrorCode.RoleNameTaken,
      ['Thủ quỹ'],
      'The role name is already used for the role Thủ quỹ. Choose another name',
    ],
    [
      'the role and the administrator are said in English',
      EApiErrorCode.RoleDetailsChanged,
      ['Kế toán', 'Trần Đức Toàn', 'Quản trị', '2027-01-12T03:05:00.000Z'],
      'The role Accountant was changed by Trần Đức Toàn, Administrator, at 10:05 12/01/2027',
    ],
    [
      'a name since given to the role is kept, though another role came with it',
      EApiErrorCode.RoleDetailsChangedByYou,
      ['Thủ quỹ', '2027-01-12T03:05:00.000Z'],
      'You changed the role Thủ quỹ in another browser tab at 10:05 12/01/2027',
    ],
  ])('in the refusal of a save in English, %s (E90, E91)', async (_case, code, mentions, text) => {
    answerSave(refuse(code, mentions));
    renderActions(true, 'en');
    await press('Edit');
    await press('Save');

    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });
});
