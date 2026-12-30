import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderWithProviders, stubModalDialogs, stubViewportWidth } from '@/test-utils';

import { CreatePartnerForm } from './create-partner-form';
import { PartnerBankAccountContent } from './partner-bank-account-content';
import { PartnerGroupDialog } from './partner-group-dialog';
import { PartnerOldCodes } from './partner-old-codes';

const LOST = 'Không kết nối được tới Finny. Hãy kiểm tra mạng rồi bấm Tải lại';

beforeAll(stubModalDialogs);

beforeEach(() => {
  stubViewportWidth(1440);
  onlineManager.setOnline(false);
});

afterEach(() => {
  vi.unstubAllGlobals();
  onlineManager.setOnline(true);
});

describe('A first read the browser holds back while offline (MSG-CHUNG-35)', () => {
  it.each([
    [
      'the rows of a card',
      <PartnerBankAccountContent key="rows" partnerId="pt-1" revealed={null} />,
      async () => screen.findByRole('row', { name: /Vietcombank/ }),
    ],
    [
      'the old codes of a partner',
      <PartnerOldCodes key="codes" partnerId="pt-1" />,
      async () => screen.findByText('—'),
    ],
    [
      'the groups of the dialog that keeps them',
      <PartnerGroupDialog key="dialog" onClose={vi.fn()} />,
      async () => screen.findByRole('row', { name: /VPP/ }),
    ],
    [
      'the groups to pick from in the form',
      <CreatePartnerForm key="form" />,
      async () => {
        const box = screen.getByRole('combobox', { name: 'Nhóm đối tác' });
        await waitFor(() => expect(box).toBeEnabled());
        return box;
      },
    ],
  ])('says so for %s, and shows them once the network is back', async (_what, ui, findRead) => {
    renderWithProviders(ui, { locale: 'vi' });

    expect(await screen.findByRole('alert')).toHaveTextContent(LOST);
    await userEvent.click(screen.getByRole('button', { name: 'Tải lại' }));
    expect(screen.getByRole('alert')).toHaveTextContent(LOST);

    act(() => onlineManager.setOnline(true));
    await expect(findRead()).resolves.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});
