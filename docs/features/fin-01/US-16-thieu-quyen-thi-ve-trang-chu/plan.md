# Plan: thiếu quyền thì về Trang chủ (TASK-1383)

Trạng thái: người dùng duyệt ngày 2026-12-26; PR 1, PR 2, PR 3 đã làm. Đọc trên `origin/develop` c88c1d35.

Ba PR nối tiếp, chỉ frontend. Không migration, không đổi API, không đổi quyền. Máy chủ vẫn là nơi chặn thật.

Đã đối chiếu nguyên văn với `finny-tai-lieu-ba` commit 22596f2 ngày 2026-12-26. Chưa gắn được `finny-claude-kit`, nên story, TC, plan viết theo mẫu của US-12, US-14 chứ chưa chạy qua `/spec`, `/plan`.

## Hiện trạng (đo ngày 2026-12-25)

Cách đo: dựng ứng dụng thật trong test với một người có pháp nhân nhưng không có ô quyền nào, mở lần lượt mọi địa chỉ của `routes`, máy chủ giả trả 403, đếm lời gọi. Dòng Bị từ chối suy ra từ lời gọi đó và từ guard của route tương ứng; chưa đếm trong bảng nhật ký thật.

Router có 60 địa chỉ sau đăng nhập: 53 cần ô quyền, 7 không cần. Cả 53 đang đứng yên tại chỗ.

| Cách trang tự xét | Địa chỉ | Dòng Bị từ chối hiện nay |
| --- | --- | --- |
| `PermissionGate` | 41: Danh mục FIN-02 (18), Đối tác (7), Kế toán (16) | Đúng 1, do gửi `POST /access/screen-checks` |
| `usePermission`, không đọc gì trước | 6: Người dùng, chi tiết pháp nhân, Phòng ban, chi tiết nhân viên, Rà soát quyền, Phiên đăng nhập | **0** |
| `usePermission`, nhưng đã gọi máy chủ trước khi xét | 3: Pháp nhân, Nhân viên, Vai trò và quyền | 1, do chính lời gọi bị từ chối |
| Tự tính từ danh sách ô | 2: `/catalogs`, `/system` | **0** |
| Chờ máy chủ trả lời | 1: chi tiết người dùng | 1, do máy chủ ghi |

US-02 ghi rằng trang Pháp nhân, Vai trò và quyền không có dòng nào; đo lại thì hai trang này có một dòng. Thêm một chỗ thiếu: `/catalogs/voucher-types/new` với người có Xem nhưng thiếu Tạo FIN-02 hiện câu từ chối mà không gửi lời báo (đọc từ code).

Bảy địa chỉ không cần ô quyền: Trang chủ, Hồ sơ của tôi, Đổi mật khẩu, Đề nghị chờ tôi duyệt, Xác nhận của Tổng giám đốc, yêu cầu đổi mã đối tác, địa chỉ không có (kể cả phân hệ chưa làm như `/cash`).

## Thiết kế

1. **Một chỗ xử lý, mỗi trang chỉ khai ô mình cần.** `PermissionGate` nhận `module`, `action`; thiếu ô thì dựng component mới `RefusedScreen` thay cho trang.
2. **`RefusedScreen`** (`features/access`) làm ba việc: gửi lời báo nếu được giao ô cần báo, mở hộp, rồi `<Navigate replace>` về Trang chủ. Dùng `replace` nên Back không gặp lại địa chỉ bị từ chối.
3. **Hộp dùng lại `NoPermissionDialog` của TASK-1317.** `RequireAuth` đang giữ state của hộp và còn sống khi chuyển trang; mở thêm một context để trang con gọi được, và cho hộp nhận câu riêng. State nằm trong bộ nhớ nên tải lại, Back, Forward không làm hộp hiện lại.
4. **Đúng một dòng nhật ký.** Nơi nào đã khiến máy chủ ghi thì không báo thêm:

| Tình huống | Ai ghi | Trình duyệt gửi lời báo |
| --- | --- | --- |
| Phiên cho biết thiếu ô khi vừa mở | Lời báo mở màn hình | Có, một lần (`screenCheckOptions`) |
| Máy chủ từ chối lần đọc của trang | Guard của route | Không |
| Đang dùng trang thì phiên cập nhật và mất ô | Không ghi vì không ai mở màn hình; lần đọc bị từ chối, nếu có, đã được guard ghi | Không |

5. **Trang gọi máy chủ trước khi xét quyền** (Pháp nhân, Nhân viên, Vai trò và quyền): đưa cổng ra ngoài, chuyển nội dung và các hook đọc dữ liệu vào component con. Thiếu bước này sẽ thành hai dòng.
6. **Không chặn chung theo địa chỉ ở `RequireAuth`.** Cách đó ít tệp hơn, nhưng `findScreenModule` chỉ biết ô Xem: nó sẽ chặn nhầm Tổng giám đốc mở trang quản trị viên để Khóa khẩn (QT-10a f) và không biết các trang cần ô Tạo, Sửa. Bù lại, một test duyệt mọi địa chỉ của router sẽ báo đỏ nếu trang mới quên khai ô.

## Câu trong hộp

| Ai, ở đâu | Câu |
| --- | --- |
| Mọi trường hợp còn lại, kể cả trang Thêm, Sửa, Đảo bút toán | MSG-CHUNG-01 |
| Trang chỉ cần ô Xem FIN-13 | MSG-CHUNG-13: "Bạn không có quyền xem sổ kế toán **tại** Hoàn Long. Hãy liên hệ quản trị viên" |
| Người giữ vai trò Quản trị, ở mọi trang FIN-02 và FIN-13 | "Vai trò Quản trị không xem, không sửa số liệu kế toán. Hãy nhờ Kế toán trưởng nếu cần số liệu" |
| Người giữ vai trò Quản trị, ở trang thêm, sửa đối tác | "Người giữ vai trò Quản trị không thêm, sửa, xóa đối tác được. Hãy nhờ kế toán" |

Code đang lệch đặc tả ở ba chỗ, sửa luôn trong PR 2: câu FIN-13 ghi "của" thay vì "tại"; trang sửa bút toán đã ghi sổ và trang đảo đang dùng câu "xem sổ kế toán" thay cho câu chung; trang thêm và trang sửa bút toán nháp chưa có câu cho vai trò Quản trị.

## Từng loại trang

| Loại | Xử lý |
| --- | --- |
| Cần một ô (Xem hay ô khác) | `PermissionGate` |
| `/catalogs`: chỉ cần một trong hai phân hệ | Về Trang chủ khi không có nhóm nào; báo ô Xem FIN-02, như `findScreenModule` đang chọn |
| `/system` | Phải chờ câu trả lời "có tham gia đề nghị gửi Tổng giám đốc không" rồi mới quyết định. Hiện hook trả `false` cả khi chưa có câu trả lời; nếu chuyển ngay thì người đó bị đưa về nhầm. Câu trả lời lỗi thì coi như không tham gia. Báo ô Xem FIN-01 |
| Chi tiết người dùng | Giữ máy chủ quyết định; bị từ chối thì về Trang chủ, không báo thêm |
| Không cần ô, địa chỉ không có | Không đổi |
| Trang chủ | Không bao giờ có cổng nên không có vòng lặp. Người không có ô nào vẫn vào được và thấy câu 6b phía sau hộp |

## Các tình huống khác

- **Chuyển pháp nhân:** `useSwitchCompanyMutation` về Trang chủ trước rồi mới nạp lại dữ liệu, nên không có hộp và không ghi dòng nào. Giữ nguyên, thêm test giữ.
- **Back sau khi chuyển:** trang cũ được mở ở pháp nhân mới, thiếu ô thì đi theo quy tắc chung. Đây là đúng lỗi của TASK-1383.
- **Đăng nhập với trang đích không có quyền:** về Trang chủ kèm hộp, một dòng. Phải mang theo câu báo của lần đăng nhập (ví dụ không vào được pháp nhân mặc định), nếu không câu này mất khi chuyển trang.
- **Quyền bị đổi giữa chừng:** phiên trên trình duyệt chỉ đọc lại ở vài chỗ. Plan này không tự thêm cách đọc lại. TASK-1339 chỉ kiểm phiên còn hay hết, không đọc lại quyền (xem mục cuối).
- **Biểu mẫu chưa lưu:** cổng gỡ trang như hiện nay, dữ liệu đang nhập mất (câu 1 của story).

## Chia PR

| PR | Phạm vi | Phụ thuộc |
| --- | --- | --- |
| 1 | Cơ chế chung và 11 địa chỉ `/system`. Sửa xong TASK-1383 và ví dụ kế toán mở `/system/users` | Tránh đụng PR #174 (sửa `employees-page`, `employee-detail-page`) |
| 2 | 42 địa chỉ còn lại: Danh mục (19), Đối tác (7), Kế toán (16) | PR 1 |
| 3 | Khoảng 28 chỗ xử lý 403 khi trang đọc dữ liệu | PR 2; cách đọc lại quyền phải chốt trước (xem mục cuối) |

Từ PR 1 tới PR 2, `/system` về Trang chủ còn Danh mục và Kế toán vẫn đứng tại chỗ. Cả hai đều chặn đúng, chỉ khác cách hiện.

## Việc theo thứ tự làm (test viết trước)

Đường dẫn tính từ `finny_fe/src/`.

| # | PR | Việc | TC | File |
| - | -- | ---- | -- | ---- |
| 1 | 1 | Hộp nhận câu riêng; context mở hộp; `RequireAuth` giữ câu thay cho cờ đúng, sai | H01, E03, R01, R02 | `features/auth/components/no-permission-dialog.tsx`, `require-auth.tsx`, `features/auth/refusal-context.ts` mới |
| 2 | 1 | `RefusedScreen`: báo, mở hộp, chuyển trang, mang theo câu báo đăng nhập | H01, H02, E01, E02, E04, E05 | `features/access/components/refused-screen.tsx` mới |
| 3 | 1 | `PermissionGate`: không truyền `fallback` thì dùng `RefusedScreen`; nhớ trang đã từng được mở để không báo khi mất ô giữa chừng | E09, E10 | `features/access/components/permission-gate.tsx`, `features/access/hooks.ts` |
| 4 | 1 | Chuyển 9 trang `usePermission` sang cổng; ba trang ở mục 5 tách phần đọc dữ liệu | H01, H03, E06 | `pages/users-page.tsx`, `companies-page.tsx`, `company-detail-page.tsx`, `departments-page.tsx`, `employees-page.tsx`, `employee-detail-page.tsx`, `roles-page.tsx`, `access-review-page.tsx`, `sessions-page.tsx` |
| 5 | 1 | `/system` chờ câu trả lời; chi tiết người dùng; mục menu theo câu 2 của story | E07, E08, E11, R03 | `pages/system-page.tsx`, `pages/user-loader.tsx`, `features/access/hooks.ts`, `constants/navigation.ts` |
| 6 | 1 | Đổi R65 trong test và test duyệt địa chỉ `/system` | H02, H03, R04 | `router.test.tsx`, test của các trang trên |
| 7 | 2 | Bỏ `fallback` ở 38 tệp; hai `AccountingRefusal` thành hook trả câu riêng; sửa ba chỗ lệch câu | H04, H05, H06, E12, E13 | `i18n/locales/*/journal.json`; các trang Danh mục, Đối tác, Kế toán; `pages/accounting-refusal.tsx`; `features/journal/components/accounting-refusal.tsx` |
| 8 | 2 | `/catalogs`; cổng ô Tạo cho Thêm loại chứng từ | E14, E15 | `pages/catalogs-page.tsx`, `pages/voucher-type-page.tsx` |
| 9 | 2 | Test duyệt đủ 53 địa chỉ; gỡ `ForbiddenState` nếu không còn nơi dùng | H03 | `router.test.tsx`, `components/common/forbidden-state.tsx` |
| 10 | 3 | Lần đọc của trang bị 403 thì về Trang chủ, không báo thêm. Thao tác ghi bị từ chối vẫn báo tại chỗ | E16, E17, R05 | các `*-loader.tsx`, `*-screen.tsx` có xử lý 403 |

Mỗi PR chạy `pnpm lint`, `type-check`, `test:ci`, `i18n:check`, và kiểm trên Chrome với máy chủ thật: đếm dòng Bị từ chối trong bảng nhật ký. Không sửa máy chủ nên không cần e2e mới; `screen-access.e2e-spec.ts` đã giữ phần ghi dòng.

## Phối hợp

- **TASK-1338, TASK-1339** (đang làm), **TASK-1335** (chờ BA): chưa có nhánh hay PR trên GitHub lúc kiểm. Dự kiến cùng sửa `require-auth.tsx`; PR nào vào sau thì rebase. PR 1 chỉ đổi phần giữ state của hộp ở tệp này.
- **PR #174** sửa hai trang Nhân viên, **PR #176** sửa `user-pages.test.tsx` và đã dùng mã US-15.
- **TASK-1287** có mục "Back sau khi chuyển pháp nhân giữ pháp nhân chọn sau cùng" (4.3 bước 2b): phần giữ pháp nhân đã đúng theo TASK-1383, phần về Trang chủ do PR 1 làm.
- **Ca cũ phải sửa kỳ vọng khi làm:** US-02 R65; US-06 H21; US-12 R03; FIN-02 US-01 R01 và R02, US-02 R26 và R27, US-06 R50, US-09 R25, US-10 R28 và R29, US-11 R19; FIN-03 US-01 E04, US-03 R07, US-07 R09 và R10. Danh sách lấy bằng tìm chữ, rà lại lúc làm từng PR.

## Rủi ro

- Người dùng không còn thấy địa chỉ mình vừa gõ, nên khó biết trang nào bị từ chối. Đây là cách đặc tả chọn; nhật ký vẫn ghi địa chỉ.
- Lời báo mất khi mạng lỗi hoặc quá giới hạn gọi, như hiện nay. Không tự gửi lại vì có thể ghi hai dòng.
- PR 2 sửa nhiều tệp nhưng cùng một kiểu; test duyệt 53 địa chỉ là chốt chặn chính.

## Lệch so với plan khi làm PR 1

- Hộp nhận câu riêng chuyển sang PR 2: các trang Hệ thống chỉ dùng câu chung nên PR 1 chưa cần.
- `/system` báo bằng `ResignedScreenReport` có sẵn, không viết component thứ hai. Tên giữ nguyên để không sửa `router.tsx` khi TASK-1339 đang làm.
- TASK-1339 đã vào `develop` (PR #178). `GET /auth/session` chỉ trả lời phiên còn hay hết, `SessionGate` không cập nhật ô quyền. Vì vậy PR 3 chưa đủ thiết kế: khi máy chủ từ chối lần đọc của trang, người dùng về được Trang chủ kèm hộp, nhưng menu vẫn theo quyền cũ tới khi tải lại trang. Cách đọc lại quyền phải trình người dùng trước khi làm, và không được đổi pháp nhân của thẻ đang nhập biểu mẫu (UC 4.3 bước 3b).

## Lệch so với plan khi làm PR 2

- `ForbiddenState` và hai `AccountingRefusal` còn lại: các chỗ xử lý 403 khi đọc dữ liệu vẫn dùng, PR 3 xét tiếp.
- Câu riêng cho vai trò Quản trị ở trang thêm, sửa đối tác xét ngay ở `PartnerPagesLayout`, vì ma trận nạp sẵn không cho vai trò này ô Xem FIN-03 nên họ dừng ở cổng ngoài.

## Thiết kế PR 3 (người dùng chọn phương án A ngày 2026-12-28)

Khi máy chủ từ chối một lần đọc của trang, trình duyệt đọc lại `GET /auth/me` đúng một lần. Không đổi API.

| Kết quả đọc lại | Xử lý |
| --- | --- |
| Cùng pháp nhân | Cập nhật phiên: menu và nút theo quyền mới; mất ô của trang thì `PermissionGate` đưa về Trang chủ kèm hộp, không báo thêm |
| Pháp nhân khác (thẻ khác đã chuyển) | Thẻ giữ pháp nhân của mình. Trang không còn gì để hiện và pháp nhân mới không cho xem thì về Trang chủ. Trang có biểu mẫu, biểu mẫu chưa lưu hoặc hộp đang mở thì ở lại (UC 4.3 bước 3b) |
| Đọc lại không được, hoặc vẫn còn ô của trang | Ở lại, câu báo tại chỗ như trước. Đọc lại không được mà đang nhập dở thì giữ dữ liệu đang nhập |

Lệch so với việc số 10: không sửa từng `*-loader.tsx`, `*-screen.tsx`. Đọc lại ở một nơi (`features/auth/use-refused-reads.ts`, gọi trong `AppLayout`) rồi để cổng quyết định, nên các trang chưa phân biệt lỗi 403 cũng theo quy tắc, và một phần phụ của trang bị từ chối thì không đẩy người dùng ra. Câu báo tại chỗ có thể hiện thoáng qua trong lúc đọc lại quyền.

Lần ghi bị từ chối không đọc lại quyền (R05).

## Hai dòng Bị từ chối thừa (sau PR 3, 2026-12-28)

Cả hai là sai sót khi code, có từ trước story này: frontend gọi route mà người dùng không có quyền, nên nhật ký ghi một lần truy cập họ không làm (QT-34 h).

| TC | Nguyên nhân | Sửa |
| --- | --- | --- |
| E21, E23 | Chuyển pháp nhân khi đang ở Trang chủ: trang không bị gỡ, nên các lần đọc được nạp lại trước khi trang biết quyền mới | `useSwitchCompanyMutation` chờ trang vẽ theo phiên mới rồi mới nạp lại, cả khi chọn lại pháp nhân của thẻ (E23) |
| E22 | Trang tài khoản luôn đọc vai trò theo pháp nhân, kể cả với Tổng giám đốc chỉ vào để Khóa khẩn (QT-10a) | Phần này chỉ hiện khi có Xem FIN-01, như thẻ Lịch sử thay đổi. Trước đây người đó thấy một câu báo lỗi ở chỗ này |

## Sửa theo review độc lập (2026-12-28)

Bốn lỗi đều là sai sót khi code của các PR trước.

| TC | Lỗi | Sửa |
| --- | --- | --- |
| E24 | Biết phiên đã sang pháp nhân khác từ một lần đọc bị từ chối nhưng không ghi lại, nên chọn lại pháp nhân của thẻ không gửi gì | `use-refused-reads.ts` ghi lại như khi một lần ghi bị từ chối |
| E18 | Lần đọc lại ở nền bị từ chối làm trang thay biểu mẫu bằng câu báo | Giữ dữ liệu đang hiện cho tới khi biết pháp nhân nào từ chối; chỉ hiện từ chối khi đó là pháp nhân của thẻ. Làm một nơi, áp cho mọi trang |
| E26 | Phiên của người giữ Quản trị vẫn liệt kê ô FIN-02, FIN-13 của vai trò khác, nên cổng mở trang | Máy chủ bỏ các ô mà QT-31.5 khóa khỏi `permissions` của phiên, và `POST /access/screen-checks` ghi một dòng cho chúng. Chỉ bớt ô vốn bị mọi route từ chối |
| E25 | Câu trả lời về quyền của lúc trước được dùng sau khi phiên đã đổi | Bỏ câu trả lời nếu đã có lần chuyển pháp nhân từ lúc hỏi |
| E27 | Biểu mẫu đối tác không khai có dữ liệu chưa lưu (có từ trước) | `useUnsavedChanges` trong `PartnerForm` |
| E28 | Giữ dữ liệu làm mất dấu lần từ chối, nên chỗ tự đọc lại theo chu kỳ không dừng | Nhập đối tác và đối soát xét `fetchFailureReason`, còn nhớ lần từ chối |

E26 có sửa máy chủ: không migration, không đổi hình dạng API; `withoutPartnerWrites` thành `withoutAdministratorRefusals`.
