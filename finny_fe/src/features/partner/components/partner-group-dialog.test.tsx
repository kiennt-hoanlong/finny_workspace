import { useState } from 'react';

import { EApiErrorCode, EAuditObjectType } from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { makeQueryClient } from '@/lib';
import {
  emptyPartnerGroupFixture,
  focusAsOpened,
  partnerGroupFixture,
  partnerGroupPageFixture,
  press,
  refuseLate,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { PartnerGroupDialog } from './partner-group-dialog';

import type { IPartnerGroup } from '@finny/shared';

const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const DELETE_VT = 'Xóa nhóm VT? Việc này không hoàn tác được';
const IN_USE = 'Nhóm đang có 3 đối tác nên không xóa được. Hãy bỏ nhóm khỏi các đối tác trước';

/** Two groups: VPP with three partners, VT with none. */
const GROUPS: IPartnerGroup[] = [
  { ...partnerGroupFixture, name: 'Văn phòng phẩm', partnerCount: 3 },
  { ...emptyPartnerGroupFixture, name: 'Vật tư xây dựng' },
];

interface IWrite {
  method: string;
  path: string;
  query: Record<string, string>;
  body: unknown;
}

/** The backend of the groups: it lists what was written, and keeps every write sent to it. */
const serveGroups = (start: IPartnerGroup[] = GROUPS) => {
  const writes: IWrite[] = [];
  let groups = start;
  const keep = async (request: Request): Promise<unknown> => {
    const { pathname, searchParams } = new URL(request.url);
    const text = await request.clone().text();
    const body: unknown = text === '' ? null : JSON.parse(text);
    const path = pathname.replace('/api/backend', '');
    writes.push({ method: request.method, path, query: Object.fromEntries(searchParams), body });
    return body;
  };
  server.use(
    http.get('*/partner-groups', () =>
      HttpResponse.json({
        items: groups,
        meta: { ...partnerGroupPageFixture.meta, total: groups.length },
      }),
    ),
    http.post('*/partner-groups', async ({ request }) => {
      const added = {
        ...emptyPartnerGroupFixture,
        id: 'pg-new',
        ...((await keep(request)) as object),
      };
      groups = [...groups, added];
      return HttpResponse.json(added, { status: 201 });
    }),
    http.patch('*/partner-groups/:id', async ({ params, request }) => {
      const { name } = (await keep(request)) as { name: string };
      groups = groups.map((group) => (group.id === params.id ? { ...group, name } : group));
      return HttpResponse.json(groups.find(({ id }) => id === params.id));
    }),
    http.delete('*/partner-groups/:id', async ({ params, request }) => {
      await keep(request);
      groups = groups.filter(({ id }) => id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return writes;
};

/** Refuses the write to a group, with a 409 unless `status` says otherwise. */
const refuse = (
  method: 'post' | 'patch' | 'delete',
  body: { code: EApiErrorCode; mentions?: string[] },
  status = 409,
): void => {
  const path = method === 'post' ? '*/partner-groups' : '*/partner-groups/:id';
  server.use(http[method](path, () => HttpResponse.json({ mentions: [], ...body }, { status })));
};

const openDialog = async () => {
  const onClose = vi.fn();
  renderWithProviders(<PartnerGroupDialog onClose={onClose} />, { locale: 'vi' });
  const dialog = screen.getByRole('dialog', { name: 'Nhóm đối tác' });
  focusAsOpened(dialog);
  await waitFor(() => expect(dialog.querySelector('[aria-busy="true"]')).toBeNull());
  return { dialog, onClose };
};

/** A page that opens the dialog, as the list of the partners does. */
const Page = () => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <button onClick={() => setIsOpen(true)} type="button">
        Nhóm đối tác
      </button>
      {isOpen ? <PartnerGroupDialog onClose={() => setIsOpen(false)} /> : null}
    </>
  );
};

const addButton = () => screen.getByRole('button', { name: 'Thêm' });
const codeBox = () => screen.getByLabelText('Mã nhóm');
const nameBox = () => screen.getByLabelText('Tên nhóm');
const answer = async (question: string, button: string): Promise<void> =>
  press(button, await screen.findByRole('dialog', { name: question }));

const openNew = async (code = '', name = ''): Promise<void> => {
  await userEvent.click(addButton());
  if (code) await userEvent.type(codeBox(), code);
  if (name) await userEvent.type(nameBox(), name);
};

/** The text of every row under the header. */
const rowTexts = (): string[][] =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    );

beforeAll(stubModalDialogs);

describe('PartnerGroupDialog, the groups (UC 4.1 step 8)', () => {
  it('shows the code, the name and the partners of each group, with "Sửa" and "Xóa"', async () => {
    serveGroups();
    const { dialog } = await openDialog();

    expect(dialog).toHaveAccessibleDescription('Nhóm một tầng, không có nhóm cha');
    expect(screen.getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Mã nhóm',
      'Tên nhóm',
      'Số đối tác',
      'Thao tác',
    ]);
    expect(rowTexts()).toEqual([
      ['VPP', 'Văn phòng phẩm', '3', expect.stringMatching(/^SửaXóa/)],
      ['VT', 'Vật tư xây dựng', '0', expect.stringMatching(/^SửaXóa/)],
    ]);
    // The row to add opens from "Thêm" alone.
    expect(screen.queryByLabelText('Mã nhóm')).not.toBeInTheDocument();
  });

  it('8a says so when there is none yet', async () => {
    serveGroups([]);
    await openDialog();

    expect(screen.getByText('Chưa có nhóm đối tác')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(addButton()).toBeEnabled();
  });

  it('MSG-CHUNG-35 says that the groups could not be read, and "Tải lại" reads them', async () => {
    serveGroups();
    server.use(http.get('*/partner-groups', () => HttpResponse.error(), { once: true }));
    await openDialog();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại',
    );
    expect(screen.queryByText('Chưa có nhóm đối tác')).not.toBeInTheDocument();
    await press('Tải lại');

    expect(await screen.findByRole('row', { name: /^VPP/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('counts the partners again each time it opens: they join a group on other pages', async () => {
    serveGroups();
    const { queryClient } = renderWithProviders(<Page />, { locale: 'vi' });
    // As in the app, where a list read a moment ago is not read again.
    queryClient.setDefaultOptions(makeQueryClient().getDefaultOptions());
    await press('Nhóm đối tác');
    expect(await screen.findByRole('row', { name: /^VT Vật tư xây dựng 0/ })).toBeInTheDocument();
    await press('Đóng');

    serveGroups(GROUPS.map((group) => ({ ...group, partnerCount: 2 })));
    await press('Nhóm đối tác');

    expect(await screen.findByRole('row', { name: /^VT Vật tư xây dựng 2/ })).toBeInTheDocument();
  });

  it('"Đóng" and Esc close it at once while no row is open', async () => {
    serveGroups();
    const { onClose } = await openDialog();

    await press('Đóng');
    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe('PartnerGroupDialog, "Thêm" (QT-35 b)', () => {
  it('opens a row with the cursor in the code, and saves the code in capitals', async () => {
    const writes = serveGroups();
    const { dialog } = await openDialog();
    await userEvent.click(addButton());

    expect(codeBox()).toHaveFocus();
    expect(codeBox()).toBeRequired();
    expect(codeBox()).toHaveAccessibleDescription('Mã nhóm tối đa 20 ký tự, không trùng nhau');
    expect(addButton()).toBeDisabled();

    await userEvent.type(codeBox(), 'dv');
    // Enter in the last box presses the main button.
    await userEvent.type(nameBox(), '  Dịch vụ {Enter}');

    // Over the dialog, which stays open and covers the page.
    expect(await within(dialog).findByText('Đã thêm nhóm DV Dịch vụ')).toBeInTheDocument();
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/partner-groups',
        query: {},
        body: { code: 'DV', name: 'Dịch vụ' },
      },
    ]);
    expect(screen.queryByLabelText('Mã nhóm')).not.toBeInTheDocument();
    expect(screen.getByRole('row', { name: /^DV Dịch vụ 0/ })).toBeInTheDocument();
    await waitFor(() => expect(addButton()).toHaveFocus());
  });

  it('takes no odd character as it is typed; a pasted one is told of on "Lưu"', async () => {
    const writes = serveGroups();
    await openDialog();
    await openNew('v t/ư-1', 'Vật tư');
    expect(codeBox()).toHaveValue('vt-1');

    await userEvent.clear(codeBox());
    await userEvent.paste('VẬT TƯ');
    await press('Lưu');

    expect(
      await screen.findByText(
        'Mã nhóm chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại',
      ),
    ).toBeInTheDocument();
    expect(codeBox()).toBeInvalid();
    expect(writes).toEqual([]);
  });

  it('MSG-CHUNG-20 cuts a code pasted over 20 characters, and says so', async () => {
    serveGroups();
    await openDialog();
    await openNew();
    await userEvent.paste('A'.repeat(21));

    expect(codeBox()).toHaveValue('A'.repeat(20));
    expect(
      await screen.findByText('Mã nhóm tối đa 20 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
  });

  it('MSG-CHUNG-14 asks for both boxes', async () => {
    const writes = serveGroups();
    await openDialog();
    await openNew();
    await press('Lưu');

    expect(await screen.findByText('Chưa nhập Mã nhóm. Hãy nhập Mã nhóm')).toBeInTheDocument();
    expect(screen.getByText('Chưa nhập Tên nhóm. Hãy nhập Tên nhóm')).toBeInTheDocument();
    expect(codeBox()).toHaveFocus();
    expect(writes).toEqual([]);
  });

  it('8b tells at the code box that the code is taken, until the code changes', async () => {
    serveGroups();
    refuse('post', { code: EApiErrorCode.PartnerGroupCodeTaken, mentions: ['VT'] });
    await openDialog();
    await openNew('vt', 'Vật tư');
    await press('Lưu');

    const taken = await screen.findByText('Mã nhóm VT đã có. Hãy nhập mã nhóm khác');
    expect(codeBox()).toHaveAccessibleDescription(expect.stringContaining(taken.textContent));
    expect(codeBox()).toHaveFocus();
    expect(screen.queryByText('Chưa lưu được nhóm đối tác')).not.toBeInTheDocument();

    await userEvent.type(codeBox(), '2');
    expect(taken).not.toBeInTheDocument();
    expect(nameBox()).toHaveValue('Vật tư');
  });

  it('MSG-CHUNG-34 keeps the row when the save is lost, and gives the focus back', async () => {
    serveGroups();
    server.use(http.post('*/partner-groups', refuseLate));
    await openDialog();
    await openNew('DV', 'Dịch vụ');
    await press('Lưu');
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa lưu được nhóm đối tác');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu' })).toHaveFocus());

    server.use(http.post('*/partner-groups', () => HttpResponse.error()));
    await press('Lưu');

    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
      ),
    );
    expect(codeBox()).toHaveValue('DV');
    expect(nameBox()).toHaveValue('Dịch vụ');
  });

  it('tells why the save failed at once, while the groups are still being read again', async () => {
    serveGroups();
    await openDialog();
    server.use(
      http.post('*/partner-groups', () => HttpResponse.error()),
      http.get('*/partner-groups', async () => delay('infinite')),
    );
    await openNew('DV', 'Dịch vụ');
    await press('Lưu');

    expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được tới Finny');
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeEnabled();
  });

  it('MSG-CHUNG-01 keeps what was typed when the right to edit was taken away meanwhile', async () => {
    serveGroups();
    refuse('post', { code: EApiErrorCode.PermissionDenied }, 403);
    await openDialog();
    await openNew('DV', 'Dịch vụ');
    await press('Lưu');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên',
    );
    expect(codeBox()).toHaveValue('DV');
    expect(nameBox()).toHaveValue('Dịch vụ');
  });

  it('starts nothing else while the group is being saved', async () => {
    serveGroups();
    const { promise, resolve } = Promise.withResolvers<undefined>();
    server.use(
      http.post('*/partner-groups', async () => {
        await promise;
      }),
    );
    const { dialog, onClose } = await openDialog();
    await openNew('DV', 'Dịch vụ');
    await press('Lưu');

    expect(await screen.findByRole('button', { name: 'Đang lưu…' })).toBeDisabled();
    const enabled = within(dialog)
      .getAllByRole('button')
      .filter((button) => !button.hasAttribute('disabled'));
    // "Xóa" of the group with partners, which only says why it cannot be pressed.
    expect(enabled.map((button) => button.getAttribute('aria-disabled'))).toEqual(['true']);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();

    act(() => resolve(undefined));
    expect(await screen.findByText('Đã thêm nhóm DV Dịch vụ')).toBeInTheDocument();
  });
});

describe('PartnerGroupDialog, "Sửa" (QT-35 b)', () => {
  it('locks the code, saves the name with the version read, and gives the focus back', async () => {
    const writes = serveGroups();
    await openDialog();
    await press('Sửa nhóm VPP');

    expect(codeBox()).toHaveValue('VPP');
    expect(codeBox()).toBeDisabled();
    expect(nameBox()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Sửa nhóm VPP' })).toBeDisabled();

    await userEvent.clear(nameBox());
    await userEvent.type(nameBox(), 'Văn phòng phẩm, giấy in');
    await press('Lưu');

    expect(await screen.findByText('Đã sửa nhóm VPP')).toBeInTheDocument();
    expect(writes).toEqual([
      {
        method: 'PATCH',
        path: `/partner-groups/${partnerGroupFixture.id}`,
        query: {},
        body: {
          name: 'Văn phòng phẩm, giấy in',
          expectedUpdatedAt: partnerGroupFixture.updatedAt,
        },
      },
    ]);
    expect(screen.getByRole('row', { name: /^VPP Văn phòng phẩm, giấy in 3/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sửa nhóm VPP' })).toHaveFocus());
  });

  it('MSG-CHUNG-02 names who changed the group meanwhile, and keeps what was typed', async () => {
    serveGroups();
    refuse('patch', {
      code: EApiErrorCode.RecordChanged,
      mentions: [
        EAuditObjectType.PartnerGroup,
        'VPP',
        '',
        'Trần Thị Bình',
        'ACCOUNTANT',
        '2027-01-12T03:05:00.000Z',
      ],
    });
    await openDialog();
    await press('Sửa nhóm VPP');
    await userEvent.type(nameBox(), ' A4');
    await press('Lưu');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Nhóm đối tác VPP đã được Trần Thị Bình, Kế toán, đổi lúc 10:05 12/01/2027. ' +
        'Hãy tải lại trang để xem bản mới nhất',
    );
    expect(nameBox()).toHaveValue('Văn phòng phẩm A4');
  });

  it('forgets why the last save failed once another row opens', async () => {
    serveGroups();
    refuse('patch', { code: EApiErrorCode.NotFound }, 404);
    await openDialog();
    await press('Sửa nhóm VPP');
    await press('Lưu');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Việc này vừa được người khác làm. Hãy tải lại trang',
    );

    await press('Sửa nhóm VT');

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(codeBox()).toHaveValue('VT');
    expect(nameBox()).toHaveFocus();
  });
});

describe('PartnerGroupDialog, leaving an open row (MSG-CHUNG-37)', () => {
  it.each([
    ['"Hủy"', async () => press('Hủy')],
    ['Esc', async () => userEvent.keyboard('{Escape}')],
  ])('%s closes the row at once while nothing was typed', async (_way, leave) => {
    serveGroups();
    const { onClose } = await openDialog();
    await openNew();
    await leave();

    expect(screen.queryByLabelText('Mã nhóm')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    expect(addButton()).toHaveFocus();
  });

  it('asks before "Hủy" drops what was typed: "Ở lại" keeps it, "Vẫn rời đi" closes the row', async () => {
    serveGroups();
    const { onClose } = await openDialog();
    await openNew('DV');

    await press('Hủy');
    await answer(LEAVE, 'Ở lại');
    expect(codeBox()).toHaveValue('DV');

    await press('Hủy');
    await answer(LEAVE, 'Vẫn rời đi');
    expect(screen.queryByLabelText('Mã nhóm')).not.toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('asks before "Đóng" too, and then closes the dialog', async () => {
    serveGroups();
    const { onClose } = await openDialog();
    await openNew('DV');

    await press('Đóng');
    expect(onClose).not.toHaveBeenCalled();
    await answer(LEAVE, 'Vẫn rời đi');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('asks before another row takes the place of a changed one', async () => {
    serveGroups();
    await openDialog();
    await press('Sửa nhóm VPP');
    await userEvent.type(nameBox(), ' A4');

    await press('Sửa nhóm VT');
    await answer(LEAVE, 'Ở lại');
    expect(nameBox()).toHaveValue('Văn phòng phẩm A4');

    await press('Sửa nhóm VT');
    await answer(LEAVE, 'Vẫn rời đi');
    expect(codeBox()).toHaveValue('VT');
    expect(nameBox()).toHaveValue('Vật tư xây dựng');
    // Nothing was typed in the row that opened: it closes without a question.
    await press('Hủy');
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Mã nhóm')).not.toBeInTheDocument();
  });

  it('asks again about what is typed after a first row was left', async () => {
    serveGroups();
    await openDialog();
    await openNew('DV');
    await press('Hủy');
    await answer(LEAVE, 'Vẫn rời đi');

    await openNew('KH');
    await press('Hủy');

    expect(await screen.findByRole('dialog', { name: LEAVE })).toBeInTheDocument();
  });
});

describe('PartnerGroupDialog, "Xóa" (QT-35 b)', () => {
  it('8d dims it for a group with partners, and says why', async () => {
    const writes = serveGroups();
    await openDialog();
    const blocked = screen.getByRole('button', { name: 'Xóa nhóm VPP' });

    expect(blocked).toHaveAttribute('aria-disabled', 'true');
    await userEvent.hover(blocked);
    expect(await screen.findByRole('tooltip')).toHaveTextContent(IN_USE);
    await userEvent.click(blocked);

    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(writes).toEqual([]);
  });

  it('asks in the words of the spec, then deletes the group as it was read', async () => {
    const writes = serveGroups();
    await openDialog();
    await press('Xóa nhóm VT');
    await answer(DELETE_VT, 'Không');
    expect(writes).toEqual([]);
    expect(screen.getByRole('button', { name: 'Xóa nhóm VT' })).toHaveFocus();

    await press('Xóa nhóm VT');
    await answer(DELETE_VT, 'Xóa');

    expect(await screen.findByText('Đã xóa nhóm VT')).toBeInTheDocument();
    expect(writes).toEqual([
      {
        method: 'DELETE',
        path: `/partner-groups/${emptyPartnerGroupFixture.id}`,
        query: { expectedUpdatedAt: emptyPartnerGroupFixture.updatedAt },
        body: null,
      },
    ]);
    expect(screen.queryByRole('row', { name: /^VT/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: DELETE_VT })).not.toBeInTheDocument();
    expect(addButton()).toHaveFocus();
  });

  it('8e says that a partner joined the group meanwhile, and takes no second press', async () => {
    serveGroups();
    refuse('delete', { code: EApiErrorCode.PartnerGroupHasPartners, mentions: ['3'] });
    await openDialog();
    const pressed = screen.getByRole('button', { name: 'Xóa nhóm VT' });
    await userEvent.click(pressed);
    const joined = GROUPS.map((group) => ({ ...group, partnerCount: 3 }));
    server.use(
      http.get('*/partner-groups', () =>
        HttpResponse.json({ ...partnerGroupPageFixture, items: joined }),
      ),
    );
    await answer(DELETE_VT, 'Xóa');

    const question = screen.getByRole('dialog', { name: DELETE_VT });
    expect(await within(question).findByRole('alert')).toHaveTextContent(IN_USE);
    expect(within(question).getByRole('button', { name: 'Xóa' })).toBeDisabled();

    // A dimmed "Xóa" takes the place of the one pressed.
    await waitFor(() => expect(pressed).not.toBeInTheDocument());
    await answer(DELETE_VT, 'Không');
    expect(addButton()).toHaveFocus();
  });

  it('closes the open row of the group deleted, and nothing asks about it', async () => {
    serveGroups();
    await openDialog();
    await press('Sửa nhóm VT');
    await userEvent.type(nameBox(), ' mới');
    await press('Xóa nhóm VT');
    await answer(DELETE_VT, 'Xóa');

    expect(await screen.findByText('Đã xóa nhóm VT')).toBeInTheDocument();
    expect(screen.queryByLabelText('Tên nhóm')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: LEAVE })).not.toBeInTheDocument();
    await waitFor(() => expect(addButton()).toHaveFocus());
  });

  it('keeps what is typed in the row of another group, and puts the cursor there', async () => {
    serveGroups();
    await openDialog();
    await openNew('DV');
    await press('Xóa nhóm VT');
    await answer(DELETE_VT, 'Xóa');

    expect(await screen.findByText('Đã xóa nhóm VT')).toBeInTheDocument();
    expect(codeBox()).toHaveValue('DV');
    expect(codeBox()).toHaveFocus();
  });

  it.each([
    [`?group=${emptyPartnerGroupFixture.id}&page=2`, ''],
    [`?group=${partnerGroupFixture.id}&page=2`, `?group=${partnerGroupFixture.id}&page=2`],
  ])('leaves the list at %s filtered by no group that is gone', async (searchParams, left) => {
    serveGroups();
    const urls: string[] = [];
    renderWithProviders(<PartnerGroupDialog onClose={vi.fn()} />, {
      locale: 'vi',
      searchParams,
      hasUrlMemory: true,
      onUrlUpdate: ({ queryString }) => urls.push(queryString),
    });
    await press('Xóa nhóm VT');
    await answer(DELETE_VT, 'Xóa');

    expect(await screen.findByText('Đã xóa nhóm VT')).toBeInTheDocument();
    await waitFor(() => expect(urls.at(-1) ?? searchParams).toBe(left));
  });

  it('leaves the address alone once the page was left: it is the one of another page', async () => {
    serveGroups();
    const { promise, resolve } = Promise.withResolvers<undefined>();
    server.use(http.delete('*/partner-groups/:id', () => promise));
    const onUrlUpdate = vi.fn();
    const LeavablePage = () => {
      const [isLeft, setIsLeft] = useState(false);
      return (
        <>
          <button onClick={() => setIsLeft(true)} type="button">
            Danh mục
          </button>
          {isLeft ? null : <PartnerGroupDialog onClose={vi.fn()} />}
        </>
      );
    };
    renderWithProviders(<LeavablePage />, {
      locale: 'vi',
      searchParams: `?group=${emptyPartnerGroupFixture.id}&page=2`,
      hasUrlMemory: true,
      onUrlUpdate,
    });
    await press('Xóa nhóm VT');
    await answer(DELETE_VT, 'Xóa');
    await press('Danh mục');
    resolve(undefined);

    expect(await screen.findByText('Đã xóa nhóm VT')).toBeInTheDocument();
    expect(onUrlUpdate).not.toHaveBeenCalled();
  });
});
