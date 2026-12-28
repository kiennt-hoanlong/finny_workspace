import { EPermissionAction } from '@finny/shared';
import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  AN_PHAT,
  failFin02,
  FIN02_CHOICES,
  FIN02_PROJECT,
  holdFin02,
  makeProject,
  renderFin02App,
  serveFin02,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { routes } from './router';

const { View, Create, Update, Delete, ChangePolicy } = EPermissionAction;
const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';
const NOT_SAVED = /Dữ liệu chưa được lưu/;

const openPage = (route: string) =>
  renderFin02App({ routes, route, actions: [View, Create, Update, Delete, ChangePolicy] });

const findForm = async (): Promise<HTMLElement> => {
  const save = await screen.findByRole('button', { name: 'Lưu' });
  const form = save.closest('dialog');
  if (!form) throw new Error('"Lưu" is in no dialog');
  return form;
};

const pressReload = async (form: HTMLElement): Promise<void> =>
  userEvent.click(within(form).getByRole('button', { name: 'Tải lại' }));

const findChoice = async (form: HTMLElement, field: string | RegExp, choice: string | RegExp) => {
  await userEvent.click(within(form).getByRole('combobox', { name: field }));
  return screen.findAllByRole('option', { name: choice });
};

const openProjectForm = async () => {
  openPage('/catalogs/projects');
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm dự án' }));
  return findForm();
};

beforeEach(() => {
  stubModalDialogs();
  Element.prototype.scrollIntoView = vi.fn();
  serveFin02();
});

afterEach(() => {
  onlineManager.setOnline(true);
  window.history.replaceState(null, '', '/');
});

describe('every list to choose from in a form of FIN-02 (V9; mục 2.3 dòng 7)', () => {
  it.each(FIN02_CHOICES)(
    'US-07 H29 $name: says it failed, and "Tải lại" brings the choices',
    async ({ route, reads, open, field, choice, isReadByFrame = false }) => {
      if (isReadByFrame) failFin02(reads);
      const app = openPage(route);
      await screen.findByRole('main');
      await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
      // The page may have read the same list: the form reads it anew.
      failFin02(reads);
      app.queryClient.removeQueries({ type: 'inactive' });
      await open();
      const form = await findForm();
      expect(await within(form).findAllByRole('alert')).toHaveLength(1);

      const release = holdFin02(reads);
      await pressReload(form);
      expect(await within(form).findByText('Đang tải…')).toBeInTheDocument();
      release();

      await waitFor(() => expect(within(form).queryByText('Đang tải…')).not.toBeInTheDocument());
      expect(within(form).queryByRole('alert')).not.toBeInTheDocument();
      const [first] = await findChoice(form, field, choice);
      expect(first).toBeInTheDocument();
    },
  );
});

describe('a form whose choices are not here', () => {
  it('US-07 H28 keeps what was typed while they are read again', async () => {
    failFin02(['/projects/form-options']);
    const form = await openProjectForm();
    await within(form).findByRole('alert');
    await userEvent.type(within(form).getByLabelText('Tên dự án'), 'Cổng khách hàng');

    serveFin02();
    await pressReload(form);
    await waitFor(() => expect(within(form).queryByRole('alert')).not.toBeInTheDocument());

    expect(within(form).getByLabelText('Tên dự án')).toHaveValue('Cổng khách hàng');
  });

  it('US-07 E30 opens at once while a sub item waits for its cost types', async () => {
    const release = holdFin02(['/projects/form-options']);
    openPage(`/catalogs/projects/${FIN02_PROJECT.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm hạng mục con' }));
    const form = await findForm();
    expect(within(form).getByRole('status')).toHaveTextContent('Đang tải…');

    release();
    await waitFor(() => expect(within(form).queryByRole('status')).not.toBeInTheDocument());
    expect(await findChoice(form, 'Loại chi phí', /tiếp khách/)).toHaveLength(1);
  });

  it('US-07 E31 keeps the customer and the manager a project has', async () => {
    failFin02(['/projects/form-options']);
    openPage('/catalogs/projects');
    const row = await screen.findByRole('row', { name: /^DA-2027-01/ });
    const more = within(row).getAllByRole('button').at(-1);
    if (more) await userEvent.click(more);
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Sửa' }));
    const form = await findForm();
    await within(form).findByRole('alert');

    expect(within(form).getByRole('combobox', { name: 'Khách hàng' })).toHaveTextContent(
      AN_PHAT.name,
    );
    expect(within(form).getByRole('combobox', { name: 'Người quản lý dự án' })).toHaveTextContent(
      makeProject().manager?.fullName ?? '',
    );
  });

  it('US-06 E42 tells once of two lists that failed, and reads both again', async () => {
    const row = FIN02_CHOICES.find(({ name }) => name.startsWith('Sửa hạng mục chi phí'));
    if (!row) throw new Error('No row');
    failFin02(['/expense-items', '/accounts']);
    openPage(row.route);
    await row.open();
    const form = await findForm();
    expect(await within(form).findAllByRole('alert')).toHaveLength(1);

    serveFin02();
    const read = new Set<string>();
    const record = ({ request }: { request: Request }): void => {
      read.add(new URL(request.url).pathname);
    };
    server.events.on('request:start', record);
    await pressReload(form);
    await waitFor(() => expect(within(form).queryByRole('alert')).not.toBeInTheDocument());
    server.events.removeListener('request:start', record);
    expect([...read].toSorted()).toEqual(['/api/backend/accounts', '/api/backend/expense-items']);
  });

  it('US-07 E32 checks the fields on "Lưu" and sends nothing', async () => {
    failFin02(['/projects/form-options']);
    const writes: string[] = [];
    server.use(
      http.post('*/api/backend/projects/:id/sub-items', ({ request }) => {
        writes.push(request.url);
        return HttpResponse.json({});
      }),
    );
    openPage(`/catalogs/projects/${FIN02_PROJECT.id}`);
    await userEvent.click(await screen.findByRole('button', { name: 'Thêm hạng mục con' }));
    const form = await findForm();
    await within(form).findByRole('alert');
    await userEvent.type(within(form).getByLabelText(/^Tên/), 'Tiếp khách');
    await userEvent.click(within(form).getByRole('button', { name: 'Lưu' }));

    const costType = within(form).getByRole('combobox', { name: 'Loại chi phí' });
    await waitFor(() => expect(costType).toBeInvalid());
    expect(form).toBeInTheDocument();
    expect(within(form).getByLabelText(/^Tên/)).toHaveValue('Tiếp khách');
    expect(writes).toEqual([]);
  });

  it('US-07 R62 offline it is a lost connection, not data that was not saved', async () => {
    const app = openPage(`/catalogs/projects/${FIN02_PROJECT.id}`);
    const add = await screen.findByRole('button', { name: 'Thêm hạng mục con' });
    await waitFor(() => expect(app.queryClient.isFetching()).toBe(0));
    act(() => onlineManager.setOnline(false));
    await userEvent.click(add);
    const form = await findForm();

    expect(await within(form).findByText(LOST)).toBeInTheDocument();
    expect(within(form).queryByText(NOT_SAVED)).not.toBeInTheDocument();
    expect(within(form).getByRole('button', { name: 'Tải lại' })).toBeInTheDocument();
  });

  it('US-07 R63 stands when the answer is not what was agreed on', async () => {
    server.use(
      http.get('*/api/backend/projects/form-options', () => HttpResponse.json({ customers: 1 })),
    );
    const form = await openProjectForm();
    expect(await within(form).findByRole('alert')).toBeInTheDocument();
    expect(within(form).getByLabelText('Tên dự án')).toBeInTheDocument();
  });
});
