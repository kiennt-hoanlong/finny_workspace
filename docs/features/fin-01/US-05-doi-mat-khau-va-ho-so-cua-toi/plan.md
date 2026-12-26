# Plan: Đổi mật khẩu và Hồ sơ của tôi

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: độ dài mật khẩu 8 đến 128, kiểu dữ liệu của hồ sơ và phiên, mã lỗi mới (mật khẩu hiện tại sai, mật khẩu mới trùng cũ, pháp nhân mặc định không hợp lệ) | E01 | `packages/shared/src/auth.ts`, `profile.ts` mới, `api-error.ts` |
| 2 | Đổi mật khẩu: kiểm mật khẩu hiện tại (đếm chung với đăng nhập sai), lưu, nhật ký, email, kết thúc mọi phiên, trong một lần lưu | H01, H03, E02 đến E04, R01 đến R03, R05 | `finny_be/src/modules/auth/password-change.service.ts` mới, `auth.controller.ts`, `password-confirmation.service.ts` |
| 3 | Mẫu email "mật khẩu đã đổi" | H01 | `modules/notifications/notification-templates.ts`, `notification-kinds.ts` |
| 4 | Hồ sơ của tôi: đọc hồ sơ, lần đăng nhập trước, phòng ban, vai trò, phiên đang mở | H04 đến H06, H09 | `modules/profile/*` mới |
| 5 | Sửa số điện thoại và pháp nhân mặc định, có nhật ký | H07, E05, E06, R07, R08 | `modules/profile/*`, `modules/users/users.service.ts` |
| 6 | Kết thúc một phiên khác của mình, có nhật ký | H08, R09, R10 | `modules/profile/*`, `modules/sessions/sessions.service.ts` |
| 7 | Server của frontend: cho phép các route mới đi qua | H01, H04 | `finny_fe/server/backend-proxy.ts` |
| 8 | Trang đổi mật khẩu theo Figma 382:732: ba ô, câu báo từng nhánh, câu báo 1a, về trang đăng nhập sau khi đổi; xử lý mã lỗi phải đổi mật khẩu | H01 đến H03, R01 đến R06 | `finny_fe/src/features/auth/*`, `pages/change-password-page.tsx` |
| 9 | Trang Hồ sơ của tôi: các khối chỉ xem, biểu mẫu sửa, danh sách phiên và hộp xác nhận kết thúc phiên; mục trong menu tài khoản | H04 đến H08, E05, R07 | `finny_fe/src/features/profile/*` mới, `pages/profile-page.tsx` mới, locale `vi` và `en` |
| 10 | Server của frontend chuyển tiếp chuỗi trình duyệt của người dùng tới backend ở mọi lời gọi, để phiên và nhật ký ghi đúng thiết bị | H10 | `finny_fe/server/backend-request.ts` |
| 11 | Cập nhật tài liệu | — | `finny_be/README.md`, `.claude/rules/security-backend.md` |

## Quyết định kỹ thuật

- **Không làm danh sách mật khẩu phổ biến** (chủ dự án chốt ngày 2026-12-09). Đây là chỗ lệch đặc tả QT-03 b, cần báo BA. Phần còn lại của chính sách theo đặc tả: 8 đến 128 ký tự, có cả chữ và số, khác mật khẩu đang dùng.
- **Mật khẩu chỉ được thay khi mật khẩu vừa kiểm còn nguyên** (một lệnh ghi có điều kiện), nên hai lần đổi cùng lúc không ghi đè lên nhau, và lần đăng nhập đang kiểm mật khẩu cũ không mở được phiên.
- **Hai lần nhập mật khẩu mới được so ở màn hình**; máy chủ chỉ nhận một giá trị.
- **Kết thúc phiên đang dùng không đi qua đường "kết thúc phiên khác"**: việc đó là Đăng xuất.
- **Loại thiết bị của một phiên suy từ chuỗi trình duyệt** thành Điện thoại, Máy tính bảng hoặc Máy tính, kèm tên trình duyệt.
- **Đổi mật khẩu trong một phiên đã mở không xét hạn 24 giờ của mật khẩu tạm**: hạn đó chặn ở bước đăng nhập. Cần BA xác nhận.
- **Khóa cứng của vai trò Quản trị (QT-31.5, QT-31.6) không làm ở story này** (chủ dự án chốt): guard phân quyền hiện chỉ cộng ô quyền theo vai trò.

## Bổ sung theo đặc tả v2.39 (TASK-1144)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Kiểm nút Hủy của hộp hỏi lại mật khẩu giữ dữ liệu biểu mẫu (đã có, thêm test nếu thiếu) | H11 | `finny_fe/src/features/auth/components/confirm-password-dialog.test.tsx` |
| 2 | Câu H1c khi chưa có hồ sơ nhân viên | H12 | locale `profile` (`employments.empty`), `profile-employments` test |

- Nút Đăng xuất trên màn hình đổi mật khẩu lần đầu (1a) hoãn: Figma chưa vẽ, TASK-1144 ghi chỉ làm nếu Figma có.

## Sửa bug TASK-1348: mỗi ô mật khẩu trống một câu báo (2026-12-26)

Bỏ trống Mật khẩu mới và Nhập lại mật khẩu mới thì cả hai ô tô đỏ nhưng chỉ ô đầu có câu báo. `changePasswordFormSchema` gặp ô trống là dừng, không kiểm 2b, 2c, 2d; `change-password-form.tsx` chỉ hiện câu 2e cho ô trống đầu tiên (`firstMissing`).

- **Nguyên nhân: sai sót khi code.** Mục 6 dòng 8 ("Một lần bấm Lưu hiện cùng lúc mọi trường sai, mỗi trường một câu báo") đã có ở `docs/product/release-0/fin-01/examples-and-nfr.md` từ commit f9768d61 (2026-12-09), trước commit code cb712204 (2026-12-10). Bài học L-008 trong `lessons.md`.
- **Căn cứ:** finny-tai-lieu-ba `docs/r0-fin-01.md` commit 22596f2: 4.2 ngoại lệ 2a đến 2e, Bảng 4.2b (tên ô), mục 6 dòng 8 và dòng 22 f.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test frontend viết trước cho từng case; theo code ở develop thì R06 và R16 xanh sẵn (giữ làm rào chắn), các case còn lại đỏ | R06, R11 đến R16, E07 | `finny_fe/src/features/auth/components/change-password-form.test.tsx` |
| 2 | Schema: báo 2e cho từng ô trống rồi kiểm tiếp ô đã nhập: 2b cho ô mới; 2d khi ô hiện tại và ô mới đều đã nhập; 2c khi hai ô mật khẩu mới đều đã nhập. Bỏ `PASSWORD_MISSING_KEY` nếu không còn nơi dùng | R06, R11 đến R15 | `finny_fe/src/features/auth/schemas.ts` (`changePasswordFormSchema`) |
| 3 | Biểu mẫu: bỏ `firstMissing`, ô nào có lỗi thì hiện câu của ô đó; sửa comment ở ô nhập | R11, R12, E07 | `components/change-password-form.tsx`, `components/change-password-field.tsx` |
| 4 | Chạy lint, prettier, type-check, `test:ci`, `i18n:check` của frontend; kiểm trên app thật R06, R11 đến R16, E07 | mọi case trên | — |

- Không migration, không đổi API, backend, `@finny/shared`, locale: khóa `auth.changePassword.missing` đã nhận `{{field}}` và nhãn ô thứ ba đã là "Nhập lại mật khẩu mới" (vi), "Repeat new password" (en).
- Câu của ô thứ ba ghép theo tên ô ở Bảng 4.2b ("Chưa nhập Nhập lại mật khẩu mới. Hãy nhập đủ ba ô mật khẩu"), khác câu QC ghi trong bug; `/work` comment trên task nêu căn cứ.
- Ô đã nhập không bị so với ô trống (2c, 2d chỉ xét khi cả hai ô đã nhập): đặc tả không nói, xem câu hỏi 2 của story.
- R16 đi qua máy chủ (ô hiện tại chỉ có khoảng trắng nhận 2a): bug không đổi phần này, case chỉ để kiểm lại dòng 22 f.
- Không đụng: câu báo khi dán quá dài (`input.cut`), danh sách mật khẩu phổ biến, giao diện biểu mẫu (TASK-1349).

## Sửa bug TASK-1349: đổi mật khẩu thành modal, màn hình đổi mật khẩu lần đầu ra ngoài khung app (2026-12-26)

Đổi mật khẩu đang là trang riêng `/change-password` trong khung app cho mọi người dùng. Theo Figma 739:82245 và 736:345715: người dùng thường đổi trong modal ở Hồ sơ của tôi; người dùng mật khẩu tạm thấy màn hình hai cột như trang đăng nhập, có nút Đăng xuất. Nút Đăng xuất hoãn ở mục TASK-1144 nay làm vì Figma đã vẽ. Chủ dự án quyết ngày 2026-12-26: làm theo đặc tả, không hỏi thêm.

- **Nguyên nhân, phần modal và màn hình lần đầu: nghiêng về thiết kế đổi sau lúc code, không xác định chắc được** (không đọc được lịch sử phiên bản Figma). Căn cứ: code ngày 2026-12-10 (cb712204) vẽ theo khung 146:909 "một cột 400px giữa trang", khung này nay không còn trong tệp Figma; tài liệu ngày 2026-12-10 (e4583623) ghi Figma chưa vẽ nút Đăng xuất, nay khung 736:345715 có; đặc tả 4.2 lúc code và bản 22596f2 đều chỉ gọi "màn hình đổi mật khẩu", không nói trang hay modal. Không thêm bài học cho phần này; cần chắc hơn thì `/work` hỏi session điều phối.
- **Nguyên nhân, nút gửi ghi "Đổi mật khẩu" thay vì "Lưu": sai sót khi code.** Bước 1 có vế bấm "Lưu" từ bản v2.39 chép ngày 2026-12-10 14:37 (48ff889f), trước commit áp v2.39 lúc 17:20 (66f183af), commit này không đổi nhãn. Cùng dạng L-006: dòng Nguồn của L-006 thêm TASK-1349 (gửi session điều phối thêm vào kit), không tạo bài mới.
- **Căn cứ:** finny-tai-lieu-ba `docs/r0-fin-01.md` 22596f2: 4.2 luồng đổi mật khẩu, 1a, 2a đến 2e; mục 6 dòng 8, 19 c đến g, 22 f; MSG-CHUNG-37; 4.1 luồng đăng xuất, 6a.

Thứ tự làm theo số dòng; mỗi dòng viết test trước. Đường dẫn tính từ `finny_fe/src/`.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Chữ vi và en: nút Lưu, Hủy, dòng mô tả của modal; bỏ khóa `backToProfile` | H13, H17, E11, E12 | `i18n/locales/{vi,en}/common.json`, `profile.json` |
| 2 | Biểu mẫu dùng cho cả hai nơi: nơi dùng đưa phần nút vào, biểu mẫu báo ra ngoài là đã nhập hay chưa; bỏ đường "Quay lại Hồ sơ của tôi"; câu 2a, 2b, 2d của máy chủ nằm dưới ô của nó và mất khi ô đổi giá trị (cách của `features/project/components/project-form-dialog.tsx`), khóa tạm và lỗi khác ở khung báo trên ba ô; F5 khi đã nhập (`useBeforeUnload` như `features/accounting-policy/use-policy-year-editor.ts`) | H01, R01 đến R06, R11 đến R17, E07, E10 | `features/auth/components/change-password-form.tsx`, `change-password-field.tsx`, `features/auth/format.ts` |
| 3 | Modal: rộng 30rem, đường kẻ dưới phần đầu, nút Hủy và Lưu; Hủy, Esc và Back hỏi khi đã nhập | H13 đến H15, E08, E10, E11, R19 | `features/profile/components/change-password-dialog.tsx` mới, `profile.module.css` |
| 4 | Hồ sơ của tôi: nút mở modal thay cho đường dẫn; mở sẵn khi tới từ `/change-password`, đóng rồi thì tải lại không mở lại | H09, H13, H16, R18 | `pages/profile-page.tsx` |
| 5 | Khung hai cột của trang đăng nhập tách ra dùng chung; màn hình đổi mật khẩu lần đầu dùng khung đó ở ba cỡ | H02, H03, H17, E11 | `components/common/auth-screen.tsx` mới (CSS chuyển từ `pages/login-page.module.css`), `pages/login-page.tsx`, `pages/change-password-page.tsx` và CSS |
| 6 | Route `/change-password` ra khỏi `AppLayout`, vẫn dưới `RequireAuth`: mật khẩu tạm thì hiện màn hình lần đầu, người khác về `/profile` kèm state mở modal; `/change-password` vẫn nằm trong `isOpenWithoutCompany` để người chưa có vai trò không nhận hộp không có quyền; rà `PasswordChangeGate` | H02, H16, R18 | `router.tsx`, `features/auth/components/require-auth.tsx`, `password-change-gate.tsx`, `features/auth/config.ts` |
| 7 | Đăng xuất ở màn hình lần đầu: tách phần hỏi trước khi đăng xuất của menu tài khoản thành hook, nút Đăng xuất dùng lại hook đó | H18, E09 | `features/auth/use-logout-question.ts` mới, `components/user-menu.tsx`, `pages/change-password-page.tsx` |
| 8 | Phiên đã kết thúc khi bấm Lưu trong modal: về đăng nhập kèm câu 6a (đã có), rà đích `next` | R19 | `features/auth/hooks.ts` |
| 9 | Sửa test cũ theo route mới; lint, prettier, type-check, `test:ci`, `i18n:check`; kiểm trên app thật ở cỡ 1440, 768, 375 và tiếng Anh | mọi case PENDING | `router.test.tsx`, `require-auth.test.tsx`, `pages/app-layout.test.tsx`, `change-password-form.test.tsx`, `user-menu.test.tsx`, `features/auth/config.test.ts`; test mới của modal và của màn hình lần đầu |

- **Dùng lại, không viết bản thứ hai:** `Dialog`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `Callout`, `Button` của mindra-ui; `ChangePasswordForm`, `ChangePasswordField`, `PasswordInput` (giữ nút Hiện mật khẩu, dòng 22 f); `LeaveFormQuestion` ở `features/approval/components/leave-form-question.tsx` cho MSG-CHUNG-37 (chữ vi, en đã có ở `approval.json`); `UnsavedChangesDialog` ở `features/auth/components/unsaved-changes-dialog.tsx` cùng `hasUnsavedChanges`, `useUnsavedChanges` (`lib/use-unsaved-changes.ts`) cho câu "Vẫn đăng xuất?"; `useLogoutMutation`; `useBlocker` như `features/role/use-role-matrix-editor.ts`; `LocaleSwitcher`; câu "Đã đổi mật khẩu" của trang đăng nhập (`PASSWORD_CHANGED_LOGIN_PATH`).
- **Modal nằm ở `features/profile`, không ở `features/auth`:** `features/approval` đã import `features/auth`, nên `auth` không lấy `LeaveFormQuestion` được mà không thành vòng import.
- **Modal mở hay đóng là state của trang Hồ sơ của tôi**, không nằm trên địa chỉ: Back rời trang, đã nhập thì `useBlocker` hỏi trước.
- **Khung tablet và mobile trong Figma (736:345774, 736:345827) đang bị ẩn** và có thêm dòng giới thiệu Finny: không làm dòng đó, hai cỡ này theo cách co của trang đăng nhập. Bấm ra ngoài modal không đóng, như mọi hộp khác.
- **Không migration, không đổi API, backend, quyền, `@finny/shared`, `finny_fe/server`.** Đăng xuất với phiên mật khẩu tạm đã được máy chủ cho phép và có test (`finny_be/test/login.e2e-spec.ts`, H08).
- **PR #178 (`SessionGate`, L-004) chưa merge.** Ở nhánh đó `SessionGate` là route nằm trong `AppLayout`; màn hình lần đầu nằm ngoài `AppLayout` nên sau khi rebase phải đưa route `/change-password` xuống dưới một `SessionGate`, rồi chạy lại H15, H18, R19 (Back và câu 6a). PR đó cũng sửa `router.tsx`, `require-auth.tsx`, `hooks.ts`, `change-password-form.test.tsx`: sẽ có conflict. Không tự viết cách kiểm phiên riêng.
- **TC-02 bị ảnh hưởng:** H65 (TASK-1317) ghi "bấm Quay lại Hồ sơ của tôi" và "Trang Đổi mật khẩu mở" khi gõ thẳng địa chỉ, sẽ không còn đúng: `/release` sửa lời theo H16 của file TC này. H08, H18, E15, E67, R67 của TC-02 giữ lời, chạy lại vì màn hình đích đổi.
- **Câu báo của lần đăng nhập bằng mật khẩu tạm:** màn hình lần đầu ngoài khung app nên chỉ có câu 1a; câu 5b, 5d hiện ở lần đăng nhập sau khi đổi mật khẩu.
- **Esc khi đang gửi:** dùng `useHoldEscape` (`lib/use-hold-escape.ts`), vì Chrome tự đóng hộp sau vài lần bị từ chối.

## Sửa bug TASK-1369: lựa chọn trống ở ô Pháp nhân mặc định (2026-12-26)

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Test frontend viết trước: ô đang có giá trị vẫn có lựa chọn trống đứng đầu, rồi Hoàn Long, Mindra; chọn trống bằng chuột rồi lưu thì gửi `defaultCompanyId: null`, chỉ hiện câu lưu thành công, ô hiện trống; chọn trống bằng bàn phím; từ trống chọn lại Mindra; người không có pháp nhân nào để chọn | H19, H20, E13, E14, E15 | `finny_fe/src/features/profile/components/my-profile.test.tsx` |
| 2 | Luôn hiện lựa chọn trống ở đầu ô Pháp nhân mặc định: bỏ điều kiện `profile.defaultCompanyId === null` | H19, H20, E13, E14, E15 | `finny_fe/src/features/profile/components/profile-account-form.tsx` |
| 3 | Thêm một test e2e backend, không sửa code backend: người đang có pháp nhân mặc định hợp lệ lưu giá trị trống, nhật ký ghi trước và sau; đăng nhập lại thì vào pháp nhân đang hoạt động đầu tiên theo mã, bỏ qua pháp nhân ngừng hoạt động có mã đứng trước, `notice` là null | H20, H21 | `finny_be/test/profile.e2e-spec.ts` |
| 4 | Chạy lint, prettier, type-check, test, `i18n:check` ở frontend và e2e backend; kiểm trên app thật bằng chuột và bàn phím | H19 đến H21, E13, E14 | — |

- Nguyên nhân: tài liệu thay đổi. Bản đặc tả lúc code (v2.39, `docs/product` ở commit 48ff889f) ghi ô chỉ chọn trong các pháp nhân mình có vai trò, không nói tới lựa chọn trống; BA thêm ở bản ngày 2026-12-25 (finny-tai-lieu-ba, commit 22596f2). Không thêm bài học vào `lessons.md`.
- Không migration, không đổi API, không đổi `@finny/shared`, không thêm hay sửa chữ trong locale.
- Backend đã đúng, đã kiểm bằng code: `UpdateMyProfileDto` nhận `null`; `ProfileService.update` lưu `null` không kèm điều kiện vai trò; `chooseWorkingCompany` chọn pháp nhân đang hoạt động đầu tiên theo mã và trả `notice: null` khi chưa có pháp nhân mặc định. Test đã có cho từng nửa: `auth.rules.spec.ts`, `login.e2e-spec.ts` (H07 của TC-02: chưa từng có pháp nhân mặc định), `profile.e2e-spec.ts` (E05: lưu trống khi giá trị cũ không còn hợp lệ). Chưa có test nào đi từ giá trị hợp lệ sang trống rồi đăng nhập lại, nên thêm việc 3.
- Dòng trống là `<SelectOption value="" />` không có chữ, đúng nguyên văn "lựa chọn trống" và giống dòng đang hiện khi ô trống. `Select` của mindra-ui với dòng này: bấm chuột được (dòng có chiều cao tối thiểu); bàn phím tới được bằng Home hoặc mũi tên lên, chọn bằng Enter, gõ chữ cái thì không nhảy tới; trình đọc màn hình thấy một dòng `option` có `aria-selected` nhưng không có tên, vì `Select` chỉ lấy tên dòng từ chữ của `SelectOption` và không nhận `aria-label`. Không sửa mindra-ui trong bug này; BA trả lời câu hỏi 4 của story là cần chữ thì thêm khóa locale ở cả hai ngôn ngữ.
- Đối chiếu L-005: Bảng 4.4 dòng 4 áp dụng cho hai ô. Ô ở Hồ sơ của tôi làm ở đây. Ô ở biểu mẫu Sửa người dùng (`features/user/components/user-form-fields.tsx`, US-06) có cùng lỗi, sửa trên cùng nhánh này, ghi ở US-06 (case H27 của TC-06). Hộp Thêm người dùng không cho chọn ô này nên không đổi.
- Đối chiếu L-006: câu lưu thành công đang đúng nguyên văn Bảng 3.6 (`profile:account.saved`), không đổi. Câu H3b trong code ("Bạn không còn chọn được pháp nhân này làm mặc định. Hãy chọn pháp nhân khác") khác nguyên văn đặc tả ngày 2026-12-25; đã sửa ở PR #179 (tham chiếu TASK-1356).
- Bản chép đặc tả: cập nhật `uc-4-02` (bước 2, bước 3, H3b), Bảng 4.4 dòng 4 trong `uc-4-04` và mục b của QT-08 trong `rules.md`. Ghi chú của biểu đồ 11 trong `sequences.md` còn theo bản cũ; khi cần đối chiếu thì đọc repo BA.
