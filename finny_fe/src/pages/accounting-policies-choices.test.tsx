import {
  EAccountingPolicyKey,
  EApiErrorCode,
  EPermissionAction,
  isPolicyValueAtLaw,
  POLICY_DEFINITIONS,
} from '@finny/shared';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';

import { makeFiscalYear, renderFin02App, server, stubModalDialogs } from '@/test-utils';

import { routes } from '../router';

import type { IAccountingPolicyYear, IApplyPolicyYearInput } from '@finny/shared';

const { View, Update, ChangePolicy } = EPermissionAction;
const { FixedAssetThreshold } = EAccountingPolicyKey;
const CHOICES = '/catalogs/accounting-policies?tab=choices&year=fy-2027';
const THRESHOLD = 'Ngưỡng ghi nhận tài sản cố định';
const MONTHS = 'Số tháng phân bổ công cụ dụng cụ tối đa';
const LEAVE = 'Dữ liệu chưa lưu sẽ mất. Vẫn rời đi?';
const LOCKED =
  'Năm 2027 đã có bút toán ghi sổ nên lựa chọn chính sách của năm không đổi được. Hãy khai báo giá trị mới cho năm 2028';
const NO_REGULATION =
  'Giá trị khác mặc định theo luật mà chưa có quy chế. Hãy chọn quy chế hạch toán kế toán đã ban hành lựa chọn này';

const makeYear = (
  {
    isApplied,
    isLocked = false,
    year = 2027,
  }: Partial<IAccountingPolicyYear> & {
    isLocked?: boolean;
  },
  values: Partial<Record<EAccountingPolicyKey, string>> = {},
): IAccountingPolicyYear => ({
  fiscalYearId: `fy-${year}`,
  year,
  isApplied: isApplied ?? false,
  choices: POLICY_DEFINITIONS.map(({ key, lawValue, legalBasis, isFixed }) => ({
    key,
    value: values[key] ?? lawValue,
    legalBasis,
    regulation: null,
    reason: null,
    isFixed,
    isLocked,
    isAtLaw: isPolicyValueAtLaw(key, values[key] ?? lawValue),
    updatedAt: isApplied ? '2027-01-12T03:05:00.000Z' : null,
  })),
});

/** The backend of the tab: a year not applied keeps what the command sends. */
const openChoices = async ({
  first = makeYear({}),
  hasEntry = false,
  actions = [View, ChangePolicy],
}: {
  first?: IAccountingPolicyYear;
  hasEntry?: boolean;
  actions?: EPermissionAction[];
} = {}) => {
  let saved = first;
  const applied: IApplyPolicyYearInput[] = [];
  server.use(
    http.get('*/api/backend/accounting-regulations', () => HttpResponse.json([])),
    http.get('*/api/backend/accounting-regulations/options', () =>
      HttpResponse.json([
        { id: 'qc-1', documentNo: '01/2027/QC-HL', topic: 'OTHER', isMissingFile: false },
        { id: 'qc-2', documentNo: '02/2027/QC-HL', topic: 'OTHER', isMissingFile: true },
      ]),
    ),
    http.get('*/api/backend/fiscal-years', () =>
      HttpResponse.json([
        makeFiscalYear({ id: 'fy-2027', year: 2027 }),
        makeFiscalYear({ id: 'fy-2028', year: 2028 }),
      ]),
    ),
    http.get('*/api/backend/accounting-policies/:id', ({ params }) =>
      HttpResponse.json(params.id === 'fy-2028' ? makeYear({ year: 2028 }) : saved),
    ),
    http.get('*/api/backend/control-settings', () =>
      HttpResponse.json({
        parameters: [],
        ceoOptions: [],
        requiresCeoConfirmation: true,
        canEditCeoOptions: false,
      }),
    ),
    http.post('*/api/backend/accounting-policies/:id/apply', async ({ request }) => {
      const input = (await request.json()) as IApplyPolicyYearInput;
      applied.push(input);
      const values = Object.fromEntries(
        (input.choices ?? []).map(({ key, value }) => [key, value]),
      );
      saved = makeYear({ isApplied: true, isLocked: hasEntry }, values);
      return HttpResponse.json(saved);
    }),
  );
  const app = renderFin02App({ routes, route: CHOICES, actions });
  await screen.findByRole('row', { name: new RegExp(THRESHOLD) });
  return {
    ...app,
    applied,
    lockYear: () => {
      saved = makeYear({ isApplied: true, isLocked: true });
    },
  };
};

const rowOf = (name: string) => screen.getByRole('row', { name: new RegExp(name) });

const openDialog = async (name: string) => {
  await userEvent.click(within(rowOf(name)).getByRole('button', { name: 'Sửa' }));
  return screen.findByRole('dialog');
};

const retype = async (dialog: HTMLElement, label: string, text: string) => {
  const input = within(dialog).getByLabelText(label);
  await userEvent.clear(input);
  if (text) await userEvent.type(input, text);
};

const pickRegulation = async (dialog: HTMLElement, documentNo: string) => {
  await userEvent.click(within(dialog).getByLabelText('Quy chế dẫn chiếu'));
  await userEvent.click(await screen.findByRole('option', { name: documentNo }));
};

const pressSave = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }));

const changeThreshold = async (value = '20.000.000', documentNo = '01/2027/QC-HL') => {
  const dialog = await openDialog(THRESHOLD);
  await retype(dialog, 'Giá trị', value);
  await pickRegulation(dialog, documentNo);
  await userEvent.type(within(dialog).getByLabelText('Lý do'), 'Tài sản nhỏ');
  await pressSave(dialog);
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
};

const pressApply = async () =>
  userEvent.click(screen.getByRole('button', { name: 'Áp dụng cho năm' }));

const answerLeave = async (answer: 'Ở lại' | 'Vẫn rời đi') => {
  const dialog = await screen.findByRole('dialog');
  expect(within(dialog).getByText(LEAVE)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: answer }));
};

const chooseYear = async (name: string) => {
  await userEvent.click(screen.getByLabelText('Năm tài chính'));
  await userEvent.click(await screen.findByRole('option', { name }));
};

describe('Lựa chọn chính sách của một năm (FIN-02 UC 4.7 bước 3 đến 5)', () => {
  beforeEach(() => {
    stubModalDialogs();
  });

  it('H30, E70 keeps a change on the screen, applies all that shows, then "Sửa" says 5b', async () => {
    const { applied } = await openChoices({ hasEntry: true });

    await changeThreshold();

    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000 đồng, dùng trên 1 năm');
    expect(rowOf(THRESHOLD)).toHaveTextContent('01/2027/QC-HL');
    expect(screen.getByText(/^Năm 2027 chưa áp dụng lựa chọn chính sách/)).toBeInTheDocument();
    expect(applied).toHaveLength(0);

    await pressApply();

    await screen.findByText('Đã áp dụng lựa chọn chính sách năm 2027 cho Hoàn Long');
    expect(applied[0]?.choices).toHaveLength(11);
    expect(applied[0]?.choices).toContainEqual({
      key: FixedAssetThreshold,
      value: '20000000',
      legalBasis: 'Thông tư 45/2013/TT-BTC Điều 3',
      regulationId: 'qc-1',
      reason: 'Tài sản nhỏ',
    });
    expect(screen.queryByRole('button', { name: 'Áp dụng cho năm' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Sửa' })).toHaveLength(9);

    await userEvent.click(within(rowOf(THRESHOLD)).getByRole('button', { name: 'Sửa' }));

    expect(screen.getByText(LOCKED)).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('E73 an entry posted while the dialog is open: says 5b, then at every "Sửa"', async () => {
    const { lockYear } = await openChoices({ first: makeYear({ isApplied: true }) });
    server.use(
      http.patch('*/api/backend/accounting-policies/:id/:key', () => {
        lockYear();
        return HttpResponse.json(
          { code: EApiErrorCode.PolicyYearLocked, message: 'locked', mentions: ['2027', '2028'] },
          { status: 409 },
        );
      }),
    );
    const dialog = await openDialog(MONTHS);
    await pressSave(dialog);

    expect(await within(dialog).findByText(LOCKED)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    await userEvent.click(within(rowOf(THRESHOLD)).getByRole('button', { name: 'Sửa' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText(LOCKED)).toBeInTheDocument();
  });

  it('E75 a value taken back is no change: leaving asks nothing', async () => {
    const { router } = await openChoices();
    await changeThreshold();

    const dialog = await openDialog(THRESHOLD);
    await retype(dialog, 'Giá trị', '30.000.000');
    await pressSave(dialog);
    await router.navigate('/catalogs');

    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs'));
    expect(screen.queryByText(LEAVE)).not.toBeInTheDocument();
  });

  it('E76 leaving with a change asks; "Ở lại" keeps it, "Vẫn rời đi" drops it', async () => {
    const { router } = await openChoices();
    await changeThreshold();

    void router.navigate('/catalogs');
    await answerLeave('Ở lại');
    expect(router.state.location.pathname).toBe('/catalogs/accounting-policies');
    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000 đồng');

    void router.navigate('/catalogs');
    await answerLeave('Vẫn rời đi');
    await waitFor(() => expect(router.state.location.pathname).toBe('/catalogs'));
  });

  it('E77 (3a) another year or tab asks too; "Ở lại" keeps the year, the tab and the value', async () => {
    await openChoices();
    await changeThreshold();

    await chooseYear('Năm 2028');
    await answerLeave('Ở lại');
    expect(screen.getByText('Lựa chọn chính sách năm 2027')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('tab', { name: 'Quy chế hạch toán' }));
    await answerLeave('Ở lại');
    expect(screen.getByRole('tab', { name: 'Lựa chọn chính sách' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000 đồng');

    await chooseYear('Năm 2028');
    await answerLeave('Vẫn rời đi');
    expect(await screen.findByText('Lựa chọn chính sách năm 2028')).toBeInTheDocument();
    expect(rowOf(THRESHOLD)).toHaveTextContent('30.000.000 đồng');

    await chooseYear('Năm 2027');
    expect(await screen.findByText('Lựa chọn chính sách năm 2027')).toBeInTheDocument();
    expect(rowOf(THRESHOLD)).toHaveTextContent('30.000.000 đồng');
  });

  it('E78 (5d) a regulation without its signed file is marked, and stops nothing', async () => {
    await openChoices();

    await changeThreshold('20.000.000', '02/2027/QC-HL');

    expect(within(rowOf(THRESHOLD)).getByText('Thiếu tệp')).toBeInTheDocument();
    expect(rowOf(THRESHOLD)).toHaveTextContent(
      'Quy chế 02/2027/QC-HL chưa có tệp bản đã ký của người đại diện theo pháp luật. Nên đính kèm tệp',
    );
  });

  it('R35 to R37 the dialog names each field missing, and the table keeps what was suggested', async () => {
    await openChoices();
    const dialog = await openDialog(THRESHOLD);
    await retype(dialog, 'Giá trị', '20.000.000');
    await retype(dialog, 'Căn cứ pháp lý', '');
    await pressSave(dialog);

    expect(await within(dialog).findByText(NO_REGULATION)).toBeInTheDocument();
    expect(within(dialog).getByText('Chưa nhập Lý do. Hãy nhập Lý do')).toBeInTheDocument();
    expect(
      within(dialog).getByText('Chưa nhập căn cứ pháp lý. Hãy nhập số hiệu văn bản và điều khoản'),
    ).toBeInTheDocument();
    expect(rowOf(THRESHOLD)).toHaveTextContent('30.000.000 đồng');
  });

  it.each([
    [THRESHOLD, '0'],
    [THRESHOLD, '-1'],
    [THRESHOLD, '20.000.000,5'],
    [THRESHOLD, 'abc'],
    [MONTHS, '0'],
    [MONTHS, '37'],
    [MONTHS, '12,5'],
  ])('R38, R39 (5f, 5g) %s does not take %s', async (name, value) => {
    await openChoices();
    const dialog = await openDialog(name);
    await retype(dialog, 'Giá trị', value);
    await pressSave(dialog);

    expect(
      await within(dialog).findByText(
        name === THRESHOLD
          ? 'Ngưỡng ghi nhận tài sản cố định phải lớn hơn 0. Hãy nhập lại'
          : 'Số tháng phân bổ công cụ dụng cụ tối đa phải từ 1 đến 36. Hãy nhập lại',
      ),
    ).toBeInTheDocument();
  });

  it('R44 (4a) without "Đổi chính sách" there is no button, and the note says no more', async () => {
    await openChoices({ actions: [View, Update] });

    expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Áp dụng cho năm' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Năm 2027 chưa áp dụng lựa chọn chính sách. Đang hiện giá trị đề xuất'),
    ).toBeInTheDocument();
  });

  it('R45 a value refused as the year is applied is told at its row, and stays on the screen', async () => {
    await openChoices();
    await changeThreshold();
    server.use(
      http.post('*/api/backend/accounting-policies/:id/apply', () =>
        HttpResponse.json(
          {
            code: EApiErrorCode.FieldsRejected,
            message: 'refused',
            fieldErrors: [
              {
                field: `choices.${FixedAssetThreshold}.regulationId`,
                code: EApiErrorCode.PolicyRegulationRequired,
                mentions: [],
              },
            ],
          },
          { status: 400 },
        ),
      ),
    );

    await pressApply();

    expect(await within(rowOf(THRESHOLD)).findByText(NO_REGULATION)).toBeInTheDocument();
    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000 đồng');
    expect(rowOf(MONTHS)).not.toHaveTextContent(NO_REGULATION);
  });

  it('R59 an amount of more than 13 digits stops the dialog, and the sentence says how many', async () => {
    await openChoices();
    const dialog = await openDialog(THRESHOLD);
    await retype(dialog, 'Giá trị', '10.000.000.000.000');
    await pressSave(dialog);

    expect(
      await within(dialog).findByText(`${THRESHOLD} tối đa 13 ký tự. Hãy rút gọn`),
    ).toBeInTheDocument();
  });

  it('E99 keeps the values changed on the screen when the choices cannot be read again', async () => {
    const { queryClient } = await openChoices();
    await changeThreshold();
    server.use(
      http.get('*/api/backend/accounting-policies/:id', () => HttpResponse.error()),
      http.get('*/api/backend/control-settings', () => HttpResponse.error()),
    );
    await act(() => queryClient.invalidateQueries());
    // The settings below, read again too, say it; the choices are still there to apply.
    expect(await screen.findByText(/Không kết nối được tới Finny/)).toBeInTheDocument();

    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000');
  });

  it.each([
    ['fails', 500, EApiErrorCode.Internal],
    ['is refused', 403, EApiErrorCode.PermissionDenied],
    ['finds nothing', 404, EApiErrorCode.NotFound],
  ])('US-17 keeps the values changed when reading the years again %s', async (_, status, code) => {
    const { queryClient } = await openChoices();
    await changeThreshold();
    const failed = vi.fn(() => HttpResponse.json({ code, message: 'x' }, { status }));
    server.use(http.get('*/api/backend/fiscal-years', failed));
    await act(async () => {
      await queryClient.invalidateQueries();
      // The screen is told of the failure in the turn after.
      await delay(10);
    });

    expect(failed).toHaveBeenCalled();
    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000');
  });

  it('changes nothing while the year is being applied', async () => {
    await openChoices();
    server.use(
      http.post('*/api/backend/accounting-policies/:id/apply', async () => {
        await delay('infinite');
        return HttpResponse.json(makeYear({ isApplied: true }));
      }),
    );

    await pressApply();

    await waitFor(() =>
      expect(within(rowOf(THRESHOLD)).getByRole('button', { name: 'Sửa' })).toBeDisabled(),
    );
    expect(screen.getByRole('button', { name: 'Áp dụng cho năm' })).toBeDisabled();
  });

  it('R47 a save that breaks says nothing changed, and keeps the values', async () => {
    await openChoices();
    await changeThreshold();
    server.use(
      http.post('*/api/backend/accounting-policies/:id/apply', () =>
        HttpResponse.json({ code: EApiErrorCode.Internal, message: 'x' }, { status: 500 }),
      ),
    );

    await pressApply();

    expect(
      await screen.findByText(
        'Áp dụng lựa chọn chính sách không thành công, dữ liệu chưa thay đổi. Hãy thử lại',
      ),
    ).toBeInTheDocument();
    expect(rowOf(THRESHOLD)).toHaveTextContent('20.000.000 đồng');
  });
});
