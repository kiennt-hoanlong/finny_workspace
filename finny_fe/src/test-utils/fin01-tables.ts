import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { press } from './fin02-forms';
import { createdUserFixture } from './msw/fixtures';
import { FIN01_CELLS } from './session';

import type { ILeadsAway } from './app-tables';

/** Every form of FIN-01 whose save opens another page. */
export const FIN01_LEADS_AWAY: ILeadsAway[] = [
  {
    name: 'Thêm người dùng',
    files: ['user/components/create-user-dialog.tsx'],
    route: '/system/users',
    permissions: FIN01_CELLS,
    fill: async () => {
      await press('Thêm người dùng');
      await userEvent.type(await screen.findByLabelText('Email'), 'qc@mindra.vn');
      await userEvent.type(screen.getByLabelText('Họ và tên'), 'Trưởng bộ phận QC');
    },
    save: async () => press('Lưu'),
    lands: `/system/users/${createdUserFixture.id}`,
  },
];
