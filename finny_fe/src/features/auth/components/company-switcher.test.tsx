import { useState } from 'react';

import { EApiErrorCode, WORKING_COMPANY_HEADER } from '@finny/shared';
import { useMutation } from '@tanstack/react-query';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { apiClient, getErrorTextKey, useUnsavedChanges } from '@/lib';
import {
  hoanLongFixture,
  mindraFixture,
  renderWithProviders,
  server,
  sessionUserFixture,
} from '@/test-utils';

import { authKeys } from '../queries';
import { useWorkingCompanyHeader } from '../use-working-company';
import { CompanySwitcher } from './company-switcher';
import { WorkingCompanyNotice } from './working-company-notice';

import type { IWorkingCompany } from '@finny/shared';

const NO_ROLE = 'Bạn không còn quyền làm việc ở pháp nhân này. Hãy chọn pháp nhân khác';
const UNSAVED = 'Dữ liệu chưa lưu sẽ mất. Vẫn chuyển pháp nhân?';
const INACTIVE = 'Đang ngừng hoạt động';
const OTHER_QUERY = ['partners', 'list'];

const DirtyForm = () => {
  useUnsavedChanges(true);
  return null;
};

interface ITopBarOptions {
  companies?: IWorkingCompany[];
  activeCompany?: IWorkingCompany | null;
  isFormDirty?: boolean;
}

const renderTopBar = ({
  companies = [hoanLongFixture, mindraFixture],
  activeCompany = hoanLongFixture,
  isFormDirty = false,
}: ITopBarOptions = {}) => {
  server.use(
    http.get('*/api/backend/auth/me', () =>
      HttpResponse.json({ ...sessionUserFixture, activeCompany }),
    ),
    http.get('*/api/backend/auth/companies', () => HttpResponse.json(companies)),
  );
  const view = renderWithProviders(
    <>
      <CompanySwitcher />
      <WorkingCompanyNotice />
      {isFormDirty ? <DirtyForm /> : null}
    </>,
    { locale: 'vi', route: '/catalogs/partners' },
  );
  view.queryClient.setQueryData(OTHER_QUERY, 'data of Hoàn Long');
  return view;
};

/** Answers the switch with the user at `company`, and returns what the requests asked for. */
const acceptSwitchTo = (company: IWorkingCompany): string[] => {
  const asked: string[] = [];
  server.use(
    http.post('*/api/backend/auth/active-company', async ({ request }) => {
      const body = await request.json();
      asked.push(JSON.stringify(body));
      return HttpResponse.json({
        ...sessionUserFixture,
        activeCompany: company,
        permissions: ['FIN-03.view'],
      });
    }),
  );
  return asked;
};

const openCompanyList = async (name = /HL · Hoàn Long/): Promise<void> => {
  await userEvent.click(await screen.findByRole('button', { name }));
};

describe('CompanySwitcher', () => {
  it('lists the companies of the user, marks the working one and labels the inactive ones (H08)', async () => {
    renderTopBar({ companies: [hoanLongFixture, { ...mindraFixture, isActive: false }] });
    await openCompanyList();
    const options = screen.getAllByRole('menuitemradio');
    expect(options.map((option) => option.textContent)).toEqual([
      'HL · Hoàn Long',
      `MDR · Mindra${INACTIVE}`,
    ]);
    expect(options.map((option) => option.getAttribute('aria-checked'))).toEqual(['true', 'false']);
  });

  it('names each company by code and short name, the name when it has none (Figma 736:361822)', async () => {
    const hoanLong = { ...hoanLongFixture, name: 'Công ty Hoàn Long', shortName: 'Hoàn Long' };
    const mindra = { ...mindraFixture, name: 'Công ty Mindra' };
    renderTopBar({ companies: [hoanLong, mindra], activeCompany: hoanLong });
    await openCompanyList(/: HL · Hoàn Long$/);
    expect(screen.getAllByRole('menuitemradio').map((option) => option.textContent)).toEqual([
      'HL · Hoàn Long',
      'MDR · Công ty Mindra',
    ]);
  });

  it('switches to the chosen company, opens the home page and starts every query over (H04)', async () => {
    const asked = acceptSwitchTo(mindraFixture);
    const { router, queryClient } = renderTopBar();
    await openCompanyList();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    expect(await screen.findByRole('button', { name: /MDR · Mindra/ })).toBeInTheDocument();
    expect(asked).toEqual([JSON.stringify({ companyId: mindraFixture.id })]);
    expect(queryClient.getQueryData(authKeys.session)).toMatchObject({
      activeCompany: mindraFixture,
      permissions: ['FIN-03.view'],
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
    await waitFor(() => expect(queryClient.getQueryData(OTHER_QUERY)).toBeUndefined());
  });

  it('does nothing when the working company itself is chosen', async () => {
    const asked = acceptSwitchTo(hoanLongFixture);
    const { router } = renderTopBar();
    await openCompanyList();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /HL · Hoàn Long/ }));
    expect(asked).toEqual([]);
    expect(router.state.location.pathname).toBe('/catalogs/partners');
  });

  it('shows the name as plain text to a user with a single company, even an inactive one (1a)', async () => {
    const onlyCompany = { ...hoanLongFixture, isActive: false };
    renderTopBar({ companies: [onlyCompany], activeCompany: onlyCompany });
    expect(await screen.findByText('HL · Hoàn Long')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByText(INACTIVE)).toHaveLength(1));
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('renders nothing without a working company', async () => {
    const { queryClient } = renderTopBar({ activeCompany: null });
    await waitFor(() => expect(queryClient.getQueryData(authKeys.session)).toBeDefined());
    expect(document.body).toHaveTextContent('');
  });

  describe('with unsaved input in a form (2a)', () => {
    it('asks first, and stays when the user says so', async () => {
      const asked = acceptSwitchTo(mindraFixture);
      const { router } = renderTopBar({ isFormDirty: true });
      await openCompanyList();
      await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
      const dialog = screen.getByRole('dialog', { name: UNSAVED });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Ở lại' }));
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      expect(asked).toEqual([]);
      expect(router.state.location.pathname).toBe('/catalogs/partners');
      expect(screen.getByRole('button', { name: /HL · Hoàn Long/ })).toBeInTheDocument();
    });

    it('switches once the user confirms', async () => {
      const asked = acceptSwitchTo(mindraFixture);
      const { router } = renderTopBar({ isFormDirty: true });
      await openCompanyList();
      await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
      const dialog = screen.getByRole('dialog', { name: UNSAVED });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn chuyển' }));
      await waitFor(() => expect(router.state.location.pathname).toBe('/'));
      expect(asked).toHaveLength(1);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('keeps the company and reads the list again when the role there is gone (3a)', async () => {
    const { router, queryClient } = renderTopBar();
    await openCompanyList();
    server.use(
      http.post('*/api/backend/auth/active-company', () =>
        HttpResponse.json({ code: EApiErrorCode.NoRoleAtCompany }, { status: 409 }),
      ),
      http.get('*/api/backend/auth/companies', () => HttpResponse.json([hoanLongFixture])),
    );
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));
    expect(await screen.findByText(NO_ROLE)).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('button')).not.toBeInTheDocument());
    expect(screen.getByText('HL · Hoàn Long')).toBeInTheDocument();
    expect(queryClient.getQueryData(authKeys.session)).toMatchObject({
      activeCompany: hoanLongFixture,
    });
    expect(router.state.location.pathname).toBe('/catalogs/partners');
    expect(queryClient.getQueryData(OTHER_QUERY)).toBe('data of Hoàn Long');
  });

  it('says that an inactive working company can only be looked at (3c, H07)', async () => {
    const inactive = { ...mindraFixture, isActive: false };
    renderTopBar({ companies: [hoanLongFixture, inactive], activeCompany: inactive });
    expect(
      await screen.findByText(
        'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(INACTIVE)).toBeInTheDocument();
  });

  it('says nothing about an active working company', async () => {
    renderTopBar();
    await screen.findByRole('button', { name: /HL · Hoàn Long/ });
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByText(INACTIVE)).not.toBeInTheDocument();
  });
});

describe('a session another tab moved to another company (3b, TASK-1379)', () => {
  const RETURN =
    'Pháp nhân đang làm việc đã đổi sang Mindra ở tab khác. Hãy chọn lại Hoàn Long trên thanh trên cùng rồi bấm Lưu lại';

  /** A form of its own page, whose save the backend answers by the company the session works in. */
  const SaveForm = () => {
    const { t } = useTranslation('common');
    const [name, setName] = useState('');
    const save = useMutation({
      mutationFn: () => apiClient('/things', z.object({ ok: z.boolean() }), { method: 'POST' }),
    });
    useUnsavedChanges(name !== '');
    useWorkingCompanyHeader();
    return (
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <input aria-label="name" onChange={(event) => setName(event.target.value)} value={name} />
        <button type="submit">save</button>
        {save.error ? <p role="alert">{t(getErrorTextKey(save.error))}</p> : null}
        {save.data ? <p>saved</p> : null}
      </form>
    );
  };

  /** The tab still shows Hoàn Long; the session works in `company`, or cannot be read. */
  const renderMovedTab = async (company: IWorkingCompany | null = mindraFixture) => {
    let sessionCompany: IWorkingCompany | null = hoanLongFixture;
    const asked: unknown[] = [];
    server.use(
      http.get('*/api/backend/auth/me', () =>
        sessionCompany
          ? HttpResponse.json({ ...sessionUserFixture, activeCompany: sessionCompany })
          : HttpResponse.json({}, { status: 500 }),
      ),
      http.get('*/api/backend/auth/companies', () =>
        HttpResponse.json([hoanLongFixture, mindraFixture]),
      ),
      http.post('*/api/backend/auth/active-company', async ({ request }) => {
        asked.push(await request.json());
        sessionCompany = hoanLongFixture;
        return HttpResponse.json({ ...sessionUserFixture, activeCompany: hoanLongFixture });
      }),
      http.post('*/api/backend/things', ({ request }) =>
        request.headers.get(WORKING_COMPANY_HEADER) === sessionCompany?.id
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ code: EApiErrorCode.WorkingCompanyChanged }, { status: 409 }),
      ),
    );
    const view = renderWithProviders(
      <>
        <CompanySwitcher />
        <SaveForm />
      </>,
      { locale: 'vi', route: '/catalogs/partners' },
    );
    await screen.findByRole('button', { name: /HL · Hoàn Long/ });
    sessionCompany = company;
    await userEvent.type(screen.getByRole('textbox', { name: 'name' }), 'An Phát');
    await userEvent.click(screen.getByRole('button', { name: 'save' }));
    await screen.findByRole('alert');
    return { ...view, asked };
  };

  it('names both companies, and keeps what was typed (H12)', async () => {
    await renderMovedTab();

    expect(screen.getByRole('alert')).toHaveTextContent(RETURN);
    expect(screen.getByRole('textbox', { name: 'name' })).toHaveValue('An Phát');
    // The tab stays at its own company: it is the session that moved.
    expect(screen.getByRole('button', { name: /HL · Hoàn Long/ })).toBeInTheDocument();
  });

  it('takes the session back without a question, keeps the form, and saves (H13)', async () => {
    const { asked, router } = await renderMovedTab();

    await openCompanyList();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /HL · Hoàn Long/ }));
    await waitFor(() => expect(asked).toEqual([{ companyId: hoanLongFixture.id }]));
    expect(screen.queryByText(UNSAVED)).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/catalogs/partners');
    expect(screen.getByRole('textbox', { name: 'name' })).toHaveValue('An Phát');

    await userEvent.click(screen.getByRole('button', { name: 'save' }));
    expect(await screen.findByText('saved')).toBeInTheDocument();
  });

  it('asks nothing more once the session is back (E10)', async () => {
    const { asked } = await renderMovedTab();
    await openCompanyList();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /HL · Hoàn Long/ }));
    await waitFor(() => expect(asked).toHaveLength(1));

    await openCompanyList();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /HL · Hoàn Long/ }));

    expect(asked).toHaveLength(1);
  });

  it('still asks before it leaves the form for another company (E11)', async () => {
    const { asked } = await renderMovedTab();
    await openCompanyList();
    await userEvent.click(screen.getByRole('menuitemradio', { name: /MDR · Mindra/ }));

    expect(await screen.findByText(UNSAVED)).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it('asks to reload when the company of the session cannot be read (E12)', async () => {
    await renderMovedTab(null);

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang',
    );
  });
});
