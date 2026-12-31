import { EApiErrorCode } from '@finny/shared';
import { screen } from '@testing-library/react';

import { ApiError } from '@/lib';
import { renderWithProviders } from '@/test-utils';

import { usePayrollImportActionProblem } from './use-payroll-import-action-problem';

const Problem = ({ error }: { error: Error }) => (
  <p>{usePayrollImportActionProblem('post', error)?.text}</p>
);

describe('usePayrollImportActionProblem: a post the server failed', () => {
  it('says that nothing was posted (UC 4.16 7b)', () => {
    renderWithProviders(<Problem error={new ApiError(500, 'English')} />, { locale: 'vi' });

    expect(
      screen.getByText(
        'Chưa ghi sổ được lần nhập, các bút toán giữ nguyên Nháp. Hãy thử lại sau ít phút',
      ),
    ).toBeInTheDocument();
  });

  it('says that the audit line was not written when that is why (FIN-21 UC 4.1, E1)', () => {
    const error = new ApiError(500, 'English', { code: EApiErrorCode.AuditLogWriteFailed });
    renderWithProviders(<Problem error={error} />, { locale: 'vi' });

    expect(
      screen.getByText('Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại'),
    ).toBeInTheDocument();
  });
});
