import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';

import {
  companyDetailFixture,
  companyEditOptionsFixture,
  renderWithProviders,
  server,
  stubModalDialogs,
} from '@/test-utils';

import { CreateCompanyDialog } from './create-company-dialog';
import { EditCompanyDialog } from './edit-company-dialog';

import type { ICompanyDetail, ICompanyEditOptions } from '@finny/shared';

const RATIO = 'Tỷ lệ sở hữu của công ty mẹ (%)';
const RATIO_INVALID =
  'Tỷ lệ sở hữu không hợp lệ. Hãy nhập số lớn hơn 50 và không quá 100, tối đa hai chữ số thập phân. Chỉ nhập khi đã chọn công ty mẹ';
const RATIO_TOO_LOW = 'Tỷ lệ sở hữu chưa đủ để là công ty mẹ. Hãy nhập trên 50';
const TAX_CODE_INVALID =
  'Mã số thuế không đúng định dạng. Hãy nhập 10 chữ số, hoặc 13 chữ số dạng 0123456789-001';
const PARENT_REQUIRED = 'Chưa chọn công ty mẹ. Hãy chọn một pháp nhân đang hoạt động';
const CODE_INVALID = 'Mã pháp nhân chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại';

const recordSaves = (method: 'post' | 'patch', path: string): unknown[] => {
  const bodies: unknown[] = [];
  server.use(
    http[method](path, async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(companyDetailFixture);
    }),
  );
  return bodies;
};
const paste = async (label: string, text: string): Promise<void> => {
  const box = await screen.findByLabelText(label);
  await userEvent.clear(box);
  await userEvent.click(box);
  await userEvent.paste(text);
};
const save = async (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Lưu' }));

describe('the form of a company', () => {
  beforeAll(stubModalDialogs);

  describe('"Thêm pháp nhân"', () => {
    const open = (): unknown[] => {
      const bodies = recordSaves('post', '*/api/backend/companies');
      renderWithProviders(<CreateCompanyDialog isOpen onClose={vi.fn()} />, { locale: 'vi' });
      return bodies;
    };
    const fill = async (): Promise<void> => {
      await userEvent.type(await screen.findByLabelText('Mã pháp nhân'), 'MDB');
      await userEvent.type(screen.getByLabelText('Tên'), 'Công ty Mindra Bắc');
      await userEvent.click(screen.getByRole('combobox', { name: 'Công ty mẹ' }));
      await userEvent.click(await screen.findByRole('option', { name: 'HL · Hoàn Long' }));
    };

    it('takes only the characters of a code as they are typed (R51)', async () => {
      open();
      await userEvent.type(await screen.findByLabelText('Mã pháp nhân'), 'HL 0Đ1,-_.');

      expect(screen.getByLabelText('Mã pháp nhân')).toHaveValue('HL01-_.');
    });

    it.each(['HL 01', 'HĐ01', 'HL,01'])('refuses the pasted code "%s" (R51)', async (code) => {
      const bodies = open();
      await fill();
      await paste('Mã pháp nhân', code);
      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(CODE_INVALID);
      expect(screen.getByLabelText('Mã pháp nhân')).toHaveAttribute('aria-invalid', 'true');
      expect(bodies).toEqual([]);
    });

    it('takes only digits and one comma in the ratio as it is typed (R08)', async () => {
      open();
      await userEvent.type(await screen.findByLabelText(RATIO), '9a2.,5,0');

      expect(screen.getByLabelText(RATIO)).toHaveValue('92,50');
    });

    it.each([
      ['92.5', RATIO_INVALID],
      ['abc', RATIO_INVALID],
      ['100,01', RATIO_INVALID],
      ['92,005', RATIO_INVALID],
      ['50', RATIO_TOO_LOW],
      ['0', RATIO_TOO_LOW],
    ])('refuses the ratio "%s" and sends nothing (R08, R50)', async (ratio, sentence) => {
      const bodies = open();
      await fill();
      await paste(RATIO, ratio);
      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(sentence);
      expect(bodies).toEqual([]);
    });

    it('names every wrong box in one save (E45)', async () => {
      const bodies = open();
      await paste('Mã pháp nhân', 'HL 01');
      await userEvent.type(screen.getByLabelText('Mã số thuế'), '123');
      await paste(RATIO, '50');
      await save();

      await screen.findAllByRole('alert');
      expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
        CODE_INVALID,
        'Chưa nhập Tên. Hãy nhập Tên',
        TAX_CODE_INVALID,
        PARENT_REQUIRED,
        RATIO_TOO_LOW,
      ]);
      expect(bodies).toEqual([]);
    });

    it('sends a ratio just above 50 (R50)', async () => {
      const bodies = open();
      await fill();
      await userEvent.type(screen.getByLabelText(RATIO), '50,01');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ ownershipRatio: '50.01' });
    });

    it.each([
      ['Mã pháp nhân', 20],
      ['Tên', 255],
      ['Tên viết tắt', 100],
      ['Địa chỉ', 500],
    ])(
      'cuts a paste too long for "%s" at %i characters and says so (E43, E44)',
      async (label, max) => {
        open();
        await paste(label, 'A'.repeat(max + 1));

        expect(await screen.findByRole('status')).toHaveTextContent(
          `${label} tối đa ${max} ký tự, phần thừa đã bị cắt. Hãy kiểm tra lại`,
        );
        expect(screen.getByLabelText(label)).toHaveValue('A'.repeat(max));
        await userEvent.type(screen.getByLabelText(label), 'B');
        expect(screen.getByLabelText(label)).toHaveValue('A'.repeat(max));
      },
    );
  });

  describe('"Sửa pháp nhân"', () => {
    const open = (
      company: Partial<ICompanyDetail> = {},
      options: Partial<ICompanyEditOptions> = {},
    ): unknown[] => {
      const bodies = recordSaves('patch', '*/api/backend/companies/:id');
      server.use(
        http.get('*/api/backend/companies/:id/form-options', () =>
          HttpResponse.json({ ...companyEditOptionsFixture, ...options }),
        ),
      );
      renderWithProviders(
        <EditCompanyDialog
          isOpen
          company={{ ...companyDetailFixture, ...company }}
          onClose={vi.fn()}
        />,
        { locale: 'vi' },
      );
      return bodies;
    };

    it('names every wrong box in one save (E45)', async () => {
      const bodies = open();
      await userEvent.clear(await screen.findByLabelText('Tên'));
      await paste('Mã số thuế', '123');
      await paste(RATIO, '49');
      await save();

      await screen.findAllByRole('alert');
      expect(screen.getAllByRole('alert').map((alert) => alert.textContent)).toEqual([
        'Chưa nhập Tên. Hãy nhập Tên',
        TAX_CODE_INVALID,
        RATIO_TOO_LOW,
      ]);
      expect(bodies).toEqual([]);
    });

    it('saves another field of a company stored with a wrong tax code (E45)', async () => {
      const bodies = open({ taxCode: 'MST cũ' });
      await userEvent.type(await screen.findByLabelText('Địa chỉ'), ' tầng 2');
      await save();

      await waitFor(() => expect(bodies).toHaveLength(1));
    });

    it('saves another field of a company stored with a ratio of 50, and refuses a new one (E40)', async () => {
      const bodies = open({ ownershipRatio: '50.00' });
      await userEvent.type(await screen.findByLabelText('Địa chỉ'), ' tầng 2');
      await save();
      await waitFor(() => expect(bodies).toHaveLength(1));
      expect(bodies[0]).toMatchObject({ ownershipRatio: '50.00' });

      await paste(RATIO, '49');
      await save();

      expect(await screen.findByRole('alert')).toHaveTextContent(RATIO_TOO_LOW);
      expect(bodies).toHaveLength(1);
    });

    it.each([
      ['Mindra', 'Mindra'],
      [null, 'Công ty TNHH Mindra'],
    ])(
      'says nobody holds the role when there is no one to choose, short name %s (H43, S1d)',
      async (shortName, named) => {
        const bodies = open({ shortName, chiefAccountant: null }, { chiefAccountants: [] });

        const box = await screen.findByRole('combobox', { name: 'Kế toán trưởng' });
        expect(box).toBeDisabled();
        expect(box).toHaveTextContent('Chọn kế toán trưởng');
        expect(box).toHaveAccessibleDescription(
          `Chưa ai giữ vai trò Kế toán trưởng tại ${named}. Hãy gán vai trò ở trang chi tiết người dùng trước`,
        );
        await save();
        await waitFor(() => expect(bodies).toHaveLength(1));
        expect(bodies[0]).toMatchObject({ chiefAccountantId: null });
      },
    );
  });
});
