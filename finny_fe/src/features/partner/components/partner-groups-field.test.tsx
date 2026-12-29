import { EApiErrorCode, PARTNER_GROUPS_MAX } from '@finny/shared';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  answerPartners,
  answerPartnerUpdates,
  emptyPartnerGroupFixture,
  partnerFixture,
  partnerGroupFixture,
  refusePartner,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { CreatePartnerForm } from './create-partner-form';
import { EditPartnerForm } from './edit-partner-form';

import type { ICodedRef, IPartnerGroup } from '@finny/shared';

const SUPPLIES = 'VPP Office supplies';
const MATERIALS = 'VT Building materials';
const PICK_AGAIN = 'A partner group you picked is no longer in the catalog. Pick again';

/** A group the partner is in that has stopped since: the groups in use leave it out. */
const stoppedGroup: ICodedRef = { id: 'pg-old', code: 'CU', name: 'Old customers' };

/** Answers the groups with `list()` each time, and keeps what was asked for. */
const answerGroups = (list: () => IPartnerGroup[]) => {
  const asked: string[] = [];
  server.use(
    http.get('*/partner-groups', ({ request }) => {
      asked.push(new URL(request.url).search);
      const items = list();
      const meta = { page: 1, limit: 100, total: items.length, totalPages: 1 };
      return HttpResponse.json({ items, meta });
    }),
  );
  return asked;
};

const getBox = () => screen.getByRole('combobox', { name: 'Partner groups' });
const listOptions = () => screen.getAllByRole('option').map((option) => option.textContent);

/** Opens the list, once the groups to pick from are there. */
const openList = async () => {
  await waitFor(() => expect(getBox()).toBeEnabled());
  await userEvent.click(getBox());
};

const press = async (group: string) =>
  userEvent.click(await screen.findByRole('option', { name: group }));

const save = async () => userEvent.click(screen.getByRole('button', { name: 'Save' }));

const fillPartner = async () => {
  await userEvent.type(screen.getByLabelText('Partner name'), 'An Phat Paper Co., Ltd');
  await userEvent.type(screen.getByLabelText('Tax code'), '0101234567');
  await userEvent.click(screen.getByLabelText('Is a supplier'));
};

beforeAll(stubModalDialogs);

describe('PartnerGroupsField', () => {
  it('offers the groups in use by code, and saves the ones picked with the note', async () => {
    const asked = answerGroups(() => [partnerGroupFixture, emptyPartnerGroupFixture]);
    const requests = answerPartners();
    const { router } = renderWithProviders(<CreatePartnerForm />);
    expect(getBox()).toHaveTextContent('Pick groups');
    await fillPartner();

    await openList();
    await screen.findByRole('option', { name: MATERIALS });
    expect(listOptions()).toEqual([SUPPLIES, MATERIALS]);
    await press(MATERIALS);
    await press(SUPPLIES);
    expect(getBox()).toHaveTextContent(`${SUPPLIES}, ${MATERIALS}`);
    // The note is the last box: Enter in it is "Lưu" (FIN-01 mục 6 dòng 19 f).
    await userEvent.type(screen.getByLabelText('Note'), ' Transfers only {Enter}');

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(asked[0]).toContain('isActive=true');
    expect(requests.bodies).toMatchObject([
      {
        groupIds: [partnerGroupFixture.id, emptyPartnerGroupFixture.id],
        note: 'Transfers only',
      },
    ]);
  });

  it('says that there is no group yet, and where one is added (table 4.2, field 18)', async () => {
    answerGroups(() => []);
    renderWithProviders(<CreatePartnerForm />, { locale: 'vi' });

    const box = screen.getByRole('combobox', { name: 'Nhóm đối tác' });
    expect(box).toHaveAccessibleDescription('Chọn một hoặc nhiều nhóm');
    await waitFor(() =>
      expect(box).toHaveTextContent(
        'Chưa có nhóm đối tác. Người có quyền Sửa thêm nhóm ở nút Nhóm đối tác của màn danh bạ',
      ),
    );
    expect(box).toBeDisabled();
    expect(box).not.toHaveAccessibleDescription();
    expect(screen.queryByText('Chọn một hoặc nhiều nhóm')).not.toBeInTheDocument();
  });

  it('says why the groups could not be read, and reads them again: what was typed stays', async () => {
    let isDown = true;
    server.use(http.get('*/partner-groups', () => (isDown ? HttpResponse.error() : undefined)));
    renderWithProviders(<CreatePartnerForm />);
    await userEvent.type(screen.getByLabelText('Partner name'), 'Minh An');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not connect to Finny. Check the network, then press Reload',
    );
    isDown = false;
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));

    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await openList();
    expect(listOptions()).toEqual([SUPPLIES, MATERIALS]);
    expect(screen.getByLabelText('Partner name')).toHaveValue('Minh An');
  });

  it('says at the box that a group left the catalog, and which one, for it to be taken out', async () => {
    let groups = [partnerGroupFixture, emptyPartnerGroupFixture];
    answerGroups(() => groups);
    answerPartners();
    server.use(
      http.post('*/partners', refusePartner(EApiErrorCode.PartnerGroupUnavailable, 400), {
        once: true,
      }),
    );
    const { router } = renderWithProviders(<CreatePartnerForm />);
    await fillPartner();
    await openList();
    await press(SUPPLIES);
    await press(MATERIALS);

    // Someone deletes the group while the form is open.
    groups = [partnerGroupFixture];
    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(PICK_AGAIN);
    expect(getBox()).toHaveFocus();
    expect(getBox()).toHaveAttribute('aria-invalid', 'true');
    const gone = `${MATERIALS} (no longer in the catalog)`;
    await waitFor(() => expect(getBox()).toHaveTextContent(`${SUPPLIES}, ${gone}`));

    const requests = answerPartners();
    await openList();
    await press(gone);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(listOptions()).toEqual([SUPPLIES]);
    await save();
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(requests.bodies).toMatchObject([{ groupIds: [partnerGroupFixture.id] }]);
  });

  it('keeps a group that has stopped since the partner joined it, and takes it out when asked', async () => {
    const updates = answerPartnerUpdates();
    const partner = { ...partnerFixture, groups: [stoppedGroup, ...partnerFixture.groups] };
    const { unmount } = renderWithProviders(<EditPartnerForm partner={partner} />);
    expect(getBox()).toHaveTextContent(`CU Old customers, ${SUPPLIES}`);

    await openList();
    await press(MATERIALS);
    // Known to have stopped, not as one picked here by mistake.
    expect(listOptions()).toEqual(['CU Old customers', SUPPLIES, MATERIALS]);
    await save();
    await waitFor(() => expect(updates).toHaveLength(1));
    unmount();

    renderWithProviders(<EditPartnerForm partner={partner} />);
    await openList();
    await press('CU Old customers');
    await save();
    await waitFor(() => expect(updates).toHaveLength(2));
    expect(updates).toMatchObject([
      { groupIds: ['pg-old', partnerGroupFixture.id, emptyPartnerGroupFixture.id] },
      { groupIds: [partnerGroupFixture.id] },
    ]);
  });

  it('asks nothing on "Cancel" once a group picked was taken out again', async () => {
    const { router } = renderWithProviders(<EditPartnerForm partner={partnerFixture} />);
    await openList();
    await press(MATERIALS);
    await press(SUPPLIES);
    await press(SUPPLIES);
    await press(MATERIALS);
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs/partners/pt-1'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('refuses more groups than a partner can be in, and sends nothing', async () => {
    const updates = answerPartnerUpdates();
    const groups = Array.from({ length: PARTNER_GROUPS_MAX }, (_, index) => ({
      id: `pg-${index}`,
      code: `N${String(index).padStart(2, '0')}`,
      name: 'A group',
    }));
    renderWithProviders(<EditPartnerForm partner={{ ...partnerFixture, groups }} />);
    await openList();
    await press(MATERIALS);
    await save();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'A partner can be in up to 20 groups. Take some out',
    );
    expect(getBox()).toHaveFocus();
    expect(updates).toEqual([]);
  });
});

describe('Note of the partner form', () => {
  it('keeps the line breaks of an imported note nobody changed', async () => {
    const updates = answerPartnerUpdates();
    const partner = { ...partnerFixture, note: 'Transfers only\nCall Ms Lan first' };
    const { unmount } = renderWithProviders(<EditPartnerForm partner={partner} />);
    const note = screen.getByLabelText('Note');
    expect(note).toHaveValue('Transfers only Call Ms Lan first');

    // The form reads a box again as the focus leaves it.
    await userEvent.click(note);
    await userEvent.tab();
    await save();
    await waitFor(() => expect(updates).toHaveLength(1));
    expect(updates[0]).not.toHaveProperty('note');
    unmount();

    renderWithProviders(<EditPartnerForm partner={partner} />);
    await userEvent.type(screen.getByLabelText('Note'), '.');
    await save();
    await waitFor(() => expect(updates).toHaveLength(2));
    expect(updates[1]).toMatchObject({ note: 'Transfers only Call Ms Lan first.' });
  });

  it('cuts what is pasted past 1,000 characters, and says so (MSG-CHUNG-20)', async () => {
    renderWithProviders(<CreatePartnerForm />, { locale: 'vi' });
    const note = screen.getByLabelText('Ghi chú');
    expect(note).toHaveAttribute('placeholder', 'Ghi chú cho kế toán');

    await userEvent.click(note);
    await userEvent.paste('x'.repeat(1001));

    expect(
      await screen.findByText('Ghi chú tối đa 1.000 ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại'),
    ).toBeInTheDocument();
    expect(note).toHaveValue('x'.repeat(1000));
  });
});
