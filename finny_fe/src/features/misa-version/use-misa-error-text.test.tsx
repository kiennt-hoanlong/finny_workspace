import { EApiErrorCode, ECompanyRole } from '@finny/shared';
import { screen } from '@testing-library/react';

import { ApiError, NetworkError } from '@/lib';
import { mindraFixture, renderWithProviders, signInWith } from '@/test-utils';

import { useMisaErrorText } from './use-misa-error-text';

import type { TMisaEntryWork } from './use-misa-error-text';

const REQUEST_ID = 'E20270128-0932';
const NUMBER = 'BT-2027-00001';
const CHANGED_AT = '2027-01-28T02:15:00.000Z';

const refusal = (status: number, code: EApiErrorCode, mentions: string[] = []): ApiError =>
  new ApiError(status, 'English', { code, requestId: REQUEST_ID, mentions });

const Sentence = ({ error, work }: { error: unknown; work: TMisaEntryWork }) => {
  const sayError = useMisaErrorText();
  return <p>{sayError(error, work)}</p>;
};

const expectSentence = async (
  error: unknown,
  work: TMisaEntryWork,
  sentence: string,
): Promise<void> => {
  signInWith([], mindraFixture);
  renderWithProviders(<Sentence error={error} work={work} />, { locale: 'vi' });
  expect(await screen.findByText(sentence)).toBeInTheDocument();
};

/** The sentences both "Lưu" and the two choices of UC 4.20 say word for word. */
const COMMON: [name: string, error: ApiError, sentence: string][] = [
  [
    '4.18 2a, the entry left the MISA version',
    refusal(404, EApiErrorCode.MisaEntryNotFound, [NUMBER]),
    'Không tìm thấy bút toán BT-2027-00001. Hãy quay về danh sách rồi chọn lại',
  ],
  [
    '4.18 4d and 4.20 3b, someone else changed it (MSG-CHUNG-02)',
    refusal(409, EApiErrorCode.MisaEntryChanged, [
      NUMBER,
      'Nguyễn Minh Khoa',
      ECompanyRole.ChiefAccountant,
      CHANGED_AT,
    ]),
    'Bút toán BT-2027-00001 đã được Nguyễn Minh Khoa, Kế toán trưởng, đổi lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
  ],
  [
    'the same, by someone with no role to name',
    refusal(409, EApiErrorCode.MisaEntryChanged, [NUMBER, 'Nguyễn Minh Khoa', '', CHANGED_AT]),
    'Bút toán BT-2027-00001 đã được Nguyễn Minh Khoa đổi lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
  ],
  [
    'the same person in another tab (MSG-CHUNG-03)',
    refusal(409, EApiErrorCode.MisaEntryChangedByYou, [NUMBER, CHANGED_AT]),
    'Bạn vừa đổi bút toán BT-2027-00001 ở thẻ trình duyệt khác lúc 09:15 28/01/2027. Hãy tải lại trang để xem bản mới nhất',
  ],
  [
    '4.20 3c, someone else chose first (MSG-CHUNG-04)',
    refusal(409, EApiErrorCode.MisaEntryHandled),
    'Việc này vừa được người khác làm. Hãy tải lại trang',
  ],
  [
    'the working company stopped meanwhile (MSG-CHUNG-08)',
    refusal(409, EApiErrorCode.CompanyInactive),
    'Mindra đang ngừng hoạt động nên chỉ xem được. Hãy chờ pháp nhân hoạt động lại',
  ],
  [
    'the right taken away meanwhile (MSG-CHUNG-13)',
    refusal(403, EApiErrorCode.PermissionDenied),
    'Bạn không có quyền sửa bút toán ở version MISA tại Mindra. Hãy liên hệ quản trị viên',
  ],
];

describe('useMisaErrorText', () => {
  it.each(COMMON)('says of an edit: %s', async (_, error, sentence) =>
    expectSentence(error, 'edit', sentence),
  );

  it.each(COMMON)('says of a choice: %s', async (_, error, sentence) =>
    expectSentence(error, 'choose', sentence),
  );

  it.each(COMMON.filter(([, error]) => error.status !== 403))(
    'says of a closing: %s',
    async (_, error, sentence) => expectSentence(error, 'close', sentence),
  );

  it('says that the user may not close the MISA version (4.19 1a)', async () =>
    expectSentence(
      refusal(403, EApiErrorCode.PermissionDenied),
      'close',
      'Bạn không có quyền chốt version MISA tại Mindra. Hãy liên hệ quản trị viên',
    ));

  it('says that an edit changed nothing', async () =>
    expectSentence(
      refusal(400, EApiErrorCode.JournalEntryNoChange, [NUMBER]),
      'edit',
      'Bút toán chưa có thay đổi nào. Hãy sửa nội dung rồi bấm Lưu',
    ));

  it('says that the original changed before the edit was sent', async () =>
    expectSentence(
      refusal(409, EApiErrorCode.MisaEntryNeedsReview, [NUMBER]),
      'edit',
      'Version gốc của bút toán này đã đổi. Hãy chọn Giữ bản đã sửa hoặc Lấy theo version gốc trước khi sửa',
    ));

  it.each<[work: TMisaEntryWork, sentence: string]>([
    ['edit', 'Sửa bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
    ['choose', 'Xử lý bút toán không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
    ['close', 'Chốt version MISA không thành công, dữ liệu chưa thay đổi. Hãy thử lại'],
  ])(
    'says that nothing changed when it failed midway (4.18 5a, 4.19 4b, 4.20 4a): %s',
    async (work, text) => expectSentence(refusal(500, EApiErrorCode.Internal), work, text),
  );

  it.each<TMisaEntryWork>(['edit', 'choose', 'close'])(
    'says that the log could not be written when that undid the work (FIN-21): %s',
    async (work) =>
      expectSentence(
        refusal(500, EApiErrorCode.AuditLogWriteFailed),
        work,
        'Không ghi được nhật ký nên thao tác chưa được thực hiện. Hãy thử lại',
      ),
  );

  it.each<TMisaEntryWork>(['edit', 'choose', 'close'])(
    'does not say that nothing changed when the answer came too late: %s',
    async (work) =>
      expectSentence(
        refusal(504, EApiErrorCode.Internal),
        work,
        'Máy chủ phản hồi quá lâu. Thao tác có thể đã được thực hiện: hãy kiểm tra lại trước khi thử lần nữa.',
      ),
  );

  it('says that Finny is out of reach, and what was typed is not saved (MSG-CHUNG-34)', async () =>
    expectSentence(
      new NetworkError(),
      'edit',
      'Không kết nối được tới Finny. Dữ liệu chưa được lưu. Hãy kiểm tra mạng rồi bấm Lưu lại',
    ));

  it('gives the code to look up when nothing else explains it (MSG-CHUNG-33)', async () =>
    expectSentence(
      refusal(400, EApiErrorCode.BadRequest),
      'choose',
      `Hệ thống gặp lỗi, mã tra cứu ${REQUEST_ID}. Hãy thử lại hoặc gửi mã này cho quản trị viên`,
    ));
});
