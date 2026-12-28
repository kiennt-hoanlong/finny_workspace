# Plan: Hai người dùng chung một trình duyệt

Lane high_risk (đụng xác thực). Dựa trên US-13 (PR #178) và TASK-1378 (PR #187), cả hai đã vào develop. Story và PR riêng, tham chiếu TASK-1339. Chủ dự án duyệt ngày 28/12/2026. Không đổi backend, không đổi schema, không có migration. Viết theo Best guess của quyết định A đến H ở story; dòng nào đổi khi chọn khác đã ghi ở từng quyết định. Lỗi và phép so ở máy chủ đã chạy thử trên Chrome thật: `artifacts/truoc-tai-hien.md`.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Mã lỗi `SESSION_USER_CHANGED` (409) và tên header `x-session-user` dùng chung; build lại `@finny/shared` | — | `packages/shared/src/api-error.ts`, `packages/shared/src/auth.ts` |
| 2 | Máy chủ của giao diện, viết test trước (L-007): một middleware đọc `sub` của mọi cookie token có mặt, so với header; lệch thì 409, ghi một dòng log, không gọi backend, không Set-Cookie. Gắn trước `limitBackendBody` ở `/api/backend/*`, và ở `/api/auth/refresh`, `/api/auth/change-password`; không gắn ở đăng nhập và đăng xuất | H09, E01, E02, E06, E09, E11 đến E13, E20, R01 đến R04, R06 đến R08 | `finny_fe/server/session-user.ts` (mới, + `session-user.test.ts`), `server/session-cookies.ts` (tách hàm đọc claims), `server/app.ts`, `server/auth-routes.ts`, `server/auth-refresh.test.ts` |
| 3 | Phần tách được (quyết định G): trả lời 401 không kèm lệnh xóa cookie khi yêu cầu không mang cookie token nào | E14 | `finny_fe/server/auth-routes.ts` (`answerSessionOver`), `server/auth-refresh.test.ts` |
| 4 | Trình duyệt gửi dấu và nghe lời từ chối, ở một chỗ: `send` gắn dấu cho mọi lời gọi cùng nguồn (đọc qua một reader như pháp nhân đang làm việc) và báo `onSessionUserChanged` khi trả lời là 409 mang mã ở việc 1 | H01, E05, E07, E09, E16 | `finny_fe/src/lib/session-user.ts` (mới, + test), `src/lib/api-client.ts` (+ test), `src/lib/index.ts` |
| 5 | Thẻ nhớ rằng nó đã bị thay người và che cả khung: reader đọc `user.id` từ bộ nhớ đệm phiên; cờ trong bộ nhớ của thẻ, đặt khi nghe việc 4, xóa trong `setSession`; `RequireAuth` dựng màn che thay cho khung; màn che gồm câu 6a chung, nút Đăng nhập (`leaveEndedSession`) và nút Đăng xuất (`useLogoutMutation`); lời kiểm phiên coi mã này là "đã hết", không phải "không xác định" | H01 đến H06, E03, E04, E08, E10, E18, E19, E22, R05 | `finny_fe/src/features/auth/use-session-user.ts` (mới, + test), `queries.ts`, `session-cache.ts`, `components/session-user-changed-notice.tsx` (mới, + `.module.css`, test), `src/pages/session-user-changed-page.tsx` (mới, truyền vào `RequireAuth` qua `router.tsx`), `use-session-end.ts`, `components/require-auth.tsx` (+ test), `components/index.ts`, `index.ts`, `src/pages/root-layout.tsx` |
| 6 | Test qua bảng route thật với MSW trả 409: lời đọc nền, điều hướng, lệnh ghi, màn che ở mọi route sau đăng nhập, cùng người thì không che, 3b giữ nguyên | H01 đến H03, H07, H08, E07, E17, R03 | `finny_fe/src/router.session.test.tsx` |
| 7 | Tài liệu: biểu đồ 2 thêm nhánh "thẻ của người khác"; mục Luồng gọi API và Server của frontend ở conventions; README của frontend; plan của US-13 bỏ mục giới hạn đã chuyển sang đây khi /release đạt | — | `docs/product/release-0/fin-01/sequences.md`, `docs/conventions.md`, `finny_fe/README.md`, `docs/features/fin-01/US-13-kiem-lai-phien-khi-dieu-huong/plan.md` |
| 8 | /release: chạy các ca nhiều thẻ trên Chrome thật với backend thật (mục cuối), gồm hai ca cần proxy làm trễ | H01 đến H10, E01 đến E08, E10, E15, E17 đến E22, R05 | — |

## Cơ chế

```mermaid
sequenceDiagram
    actor U as Người ngồi trước thẻ cũ
    participant T as Thẻ cũ (mở cho A)
    participant S as Máy chủ của giao diện
    participant BE as Backend

    Note over T,S: Ở thẻ khác A đã đăng xuất, B đã đăng nhập: cookie của trình duyệt là của B
    U->>T: Thao tác bất kỳ, hoặc thẻ tự đọc lại
    T->>S: Yêu cầu, dấu của A, cookie của B
    S->>S: So dấu với người dùng trong cookie của chính yêu cầu
    alt Khác người
        S-->>T: 409 SESSION_USER_CHANGED (không gọi backend, không đổi token, không đụng cookie)
        T-->>U: Che cả khung: câu 6a chung, nút Đăng nhập, nút Đăng xuất
        opt Bấm Đăng xuất
            T->>S: Đăng xuất (không so dấu)
            S->>BE: Kết thúc phiên trong cookie
            S-->>T: Xóa cookie
            T-->>U: Màn hình đăng nhập
        end
    else Cùng người, hoặc yêu cầu không có dấu
        S->>BE: Chuyển tiếp như trước
    end
```

- **Phát hiện đổi người.** Thẻ biết nó mở cho ai từ chính trả lời của đăng nhập hoặc `GET /auth/me` (`user.id`), và gửi id đó ở header `x-session-user` trong mọi lời gọi. Cả hai token trong cookie là JWT mang `sub` bằng đúng id này (đã kiểm với token thật). Máy chủ của giao diện đọc `sub` của cookie `access_token` và `refresh_token` có trong **chính yêu cầu đó**; có cookie nào khác dấu thì từ chối. Dấu và cookie nằm trong một yêu cầu nên không còn khoảng hở giữa "cookie đổi" và "thẻ biết".
- **Không cần chữ ký.** Máy chủ của giao diện không có khóa JWT và chỉ đọc claims, như nó đang đọc `exp`. Phép so là hàng rào cho thẻ trung thực, không phải lớp xác thực: cookie giả chỉ qua được phép so, backend vẫn từ chối chữ ký.
- **Theo người dùng, không theo phiên (quyết định A).** Không phải phát thêm dấu nào: không đổi trả lời của đăng nhập hay `GET /auth/me`. Cùng một người đăng nhập lại ở thẻ khác thì thẻ cũ dùng tiếp. Ô quyền trong thẻ đó có thể cũ: máy chủ xét lại ở từng yêu cầu; pháp nhân khác thì lệnh ghi bị chặn bằng câu 3b; mật khẩu tạm và nghỉ việc đã có lời từ chối riêng đánh dấu lại phiên của thẻ. Ca này giống hệt hiện nay, không xấu đi (backlog #1).
- **Token truy cập hết hạn.** Cookie `access_token` tự mất sau 15 phút, cookie `refresh_token` còn: phép so dùng cookie còn lại. Khác người thì từ chối trước khi có lời đổi token nào; cùng người thì 401, đổi token, gửi lại như trước (bản thử S4a, S4b). Không còn cookie nào thì không có gì để so: yêu cầu đi tiếp, nhận 401 và theo đường 6a của US-13.
- **Yêu cầu không có dấu (quyết định C)** đi qua như hiện nay: thẻ chạy bản giao diện cũ lúc triển khai, lần tải trang đầu (thẻ chưa biết người dùng), đăng nhập, liên kết tải tệp. Thẻ nhận dấu từ trả lời của chính lời đọc đầu tiên, nên nếu cookie đổi ngay sau đó thì yêu cầu kế tiếp đã lệch.
- **Mã 409, không phải 401.** 401 sẽ kéo theo lời đổi token và đường `onSessionEnd` về màn hình đăng nhập, đúng lỗi (2) của lần làm trước.
- **CSRF.** Không nới gì: lệnh ghi vẫn phải là JSON, multipart vẫn phải có `x-company-id`. Header mới là header tự đặt nên trang khác không gửi được; nó chỉ được đọc ở máy chủ của giao diện, không nằm trong danh sách header chuyển tới backend.
- **Multipart.** So trước khi đọc thân yêu cầu, đứng trước `limitBackendBody`. Tệp 20 MB bị từ chối sớm mà Chrome vẫn đọc được trả lời (đã thử khi nối thẳng; qua nginx chưa thử).
- **Log (quyết định E).** Một dòng info `session.user_changed` với mã yêu cầu, phương thức, đường dẫn. Không id, không email, không token. Không có dòng nhật ký truy cập: yêu cầu không tới backend và không ai bị từ chối một quyền.

## Hành vi ở thẻ cũ

| Sự kiện ở thẻ cũ sau khi người khác đăng nhập | Kết quả |
| --- | --- |
| Lời đọc nền (thẻ được đưa lên trước, mở menu tài khoản, trang tự đọc lại) | Bị từ chối, thẻ che cả khung ngay. Không tự sang màn hình đăng nhập. Khung bị gỡ nên không còn lời đọc nào chạy tiếp |
| Điều hướng, Back, Forward | Lời kiểm phiên bị từ chối, trang đích không dựng, màn che |
| Bấm Lưu, tải tệp lên, đổi mật khẩu | Bị từ chối, không lưu gì, màn che. Dữ liệu đang nhập mất cùng trang (như 6a: việc đang làm không lưu) |
| Trang lấy lại từ bộ nhớ của trình duyệt | US-13 đã giữ trang ẩn tới khi kiểm được phiên; lời kiểm bị từ chối nên trang cũ không hiện lại, ra màn che. Thẻ đã che mà lấy lại từ bộ nhớ thì vẫn là màn che |
| F5 | Thẻ tải lại, chưa biết người dùng nên không gửi dấu, và vào dưới tên người đang đăng nhập. Người đó không có quyền ở địa chỉ cũ thì theo hành vi thiếu quyền hiện có |
| Nút Đăng xuất trên màn che | Gửi `POST /api/auth/logout` ngay: lời này không bị so, không chờ khóa nào. Kết thúc phiên đang có trong cookie, kể cả của người vừa đăng nhập, xóa cookie, về màn hình đăng nhập không kèm câu (như đăng xuất thường) |
| Nút Đăng nhập trên màn che | Về màn hình đăng nhập kèm câu 6a chung, ô Email theo câu 2 của story. Phiên của người kia không bị đụng; đăng nhập xong thì thẻ của người kia tới lượt bị che |
| Cùng một người đăng nhập lại ở thẻ khác | Không có gì xảy ra: thẻ dùng tiếp |
| Thẻ khác chuyển pháp nhân | Không đổi người nên không bị che; lệnh ghi nhận câu 3b từ backend như trước |

- **Vì sao nút Đăng xuất luôn bấm tới được.** Sau lời bị từ chối đầu tiên thẻ đứng yên ở màn che: không có lời gọi nào còn chạy để đẩy thẻ đi, và không đoạn code nào tự điều hướng khi nhận mã này. Nút nằm ngay trên màn che, không nằm trong menu phải mở. Trước lời bị từ chối đầu tiên, nút Đăng xuất của khung vẫn chạy như thường và cũng kết thúc phiên trong cookie (bản thử S5).
- **Vì sao che cả khung thay vì giữ khung.** Giữ khung thì ô chọn pháp nhân, số đề nghị, menu của người trước còn chạy và mỗi thứ nhận 409 theo một cách. Thay cả khung ở `RequireAuth` thì trang, hộp thoại, thông báo nổi và mọi lời đọc của khung mất cùng lúc, không phải ẩn từng thứ.
- **Câu chữ.** Không thêm chuỗi nào ở locale: câu 6a chung (`auth.sessionEnded`), nhãn "Đăng nhập" (`auth.submit`) và "Đăng xuất" (`auth.logout`). Đặc tả chưa có câu cho ca này: câu 1 của story.

## Các điểm của lần làm trước

| Điểm | Xử lý |
| --- | --- |
| Nút Đăng xuất ở thẻ cũ không gửi gì mà vẫn hiện như đã thoát | Đăng xuất luôn gửi và không bao giờ bị so (H04, R05) |
| Lời đọc nền đẩy thẻ về đăng nhập trước khi bấm tới Đăng xuất | Mã 409 không đi qua đường 6a; thẻ chỉ che, không điều hướng (H03) |
| Khoảng hở giữa lúc cookie đổi và lúc ghi mã | Không còn nơi ghi thứ hai: dấu và cookie đi trong cùng một yêu cầu (H01, E01, E12) |
| Liên kết tải tệp không qua `apiClient` | Giới hạn (quyết định D): không so được; lời tải chỉ đọc, backend xét theo quyền của người đang đăng nhập (E21, backlog #2) |
| Lệnh ghi đã thực hiện mà mã đổi trước khi có trả lời | Lệnh đã qua phép so lúc cookie còn của A nên được lưu đúng tên A, trả lời không bị bỏ (E05) |
| Lời đổi token về trễ của thẻ A đụng cookie của B | Hệ quả nay chỉ còn là B phải đăng nhập lại: thẻ của B gửi dấu B với cookie A nên bị từ chối, không ghi được dưới tên A (E15). Việc 3 bỏ ca dễ gặp nhất (trả lời cho yêu cầu không mang cookie). Phần còn lại là giới hạn |
| Đăng xuất phải vẫn gửi khi chờ khóa quá giờ | Đăng xuất không lấy khóa nào; story này không thêm khóa (E16) |

## So với hai cách khác

| | Máy chủ của giao diện so (chọn) | Backend so | Mã trong localStorage (đã bỏ) |
| --- | --- | --- | --- |
| Nguyên tử với cookie | Có | Có với token còn hạn; lời đổi token vẫn phải so ở máy chủ của giao diện | Không |
| Đổi hợp đồng | Một mã lỗi, một header chỉ máy chủ của giao diện đọc | Thêm header chuyển tiếp, một guard, DTO của đổi token, test e2e | Không |
| Token hết hạn | So với cookie refresh | Backend trả 401 trước khi so được | Không liên quan |
| Đăng xuất ở thẻ cũ | Không so, luôn gửi | Như bên trái | Phải có luồng riêng |
| Nơi dễ sai | Một middleware, một chỗ ở `send`, một nhánh ở `RequireAuth` | Hai tầng cùng phải đúng | Mọi lời gọi, khóa giữa các thẻ, bộ nhớ bị chặn |

Backend là API dùng Bearer, không biết tới thẻ hay cookie; nơi giữ cookie mới là nơi so được. BroadcastChannel để báo các thẻ ngay khi có người đăng nhập cũng không dùng: nó không nguyên tử, và thêm một đường thứ hai là thêm chỗ sai.

## Điểm chạm

- **PR #178 (US-13).** Sửa tiếp các file #178 đã thêm hoặc sửa: `server/auth-routes.ts`, `server/auth-refresh.test.ts`, `lib/api-client.ts`, `lib/index.ts`, `features/auth/queries.ts` (`readFailure` thêm một dòng, thêm một khóa), `session-cache.ts` (`setSession` xóa thêm một khóa), `require-auth.tsx`, `features/auth/index.ts`, `components/index.ts`, `router.session.test.tsx`, `packages/shared/src/api-error.ts`. Ngoài ra chạm `server/app.ts`, `server/session-cookies.ts`, `pages/root-layout.tsx`, là các file #178 không sửa. Không sửa `SessionGate`, `use-session-check.ts`, `use-put-aside.ts`, `token-refresh.ts`; `session-refresh.ts` chỉ export thêm `readRefusalCode`. Không sửa `backend-proxy.ts`, backend. Mọi case 6a của US-13 phải còn xanh; ca "không còn cookie" vẫn đi đường 6a (E22). Từ US-13 E62, sau khi phiên của A kết thúc vì đổi vai trò, cookie refresh của A còn lại tới khi có người đăng nhập: thẻ của A vẫn khớp dấu và nhận câu đổi vai trò; B đăng nhập thì cookie bị thay và thẻ của A ra màn che. Route `/change-password` (TASK-1349) nằm ngoài `AppLayout` nhưng vẫn dưới `RequireAuth`, nên màn che phủ cả màn hình đó.
- **Nhánh `origin/feature/TASK-1383/thieu-quyen-ve-trang-chu`.** Cùng sửa `require-auth.tsx` nhưng khác đoạn: bên đó thêm `RefusalContext` quanh `Outlet` ở lệnh trả về cuối, story này thêm một nhánh trả về sớm ngay sau `isPending`. `features/auth/index.ts` có thể đụng nhau ở dòng export kề nhau. Không chạm `access/hooks.ts`, `permission-gate.tsx`, `router.test.tsx`. Về hành vi: F5 ở thẻ cũ rồi vào dưới tên người khác không có quyền thì đi theo màn thiếu quyền của nhánh đó. Nhánh nào merge sau thì rebase.
- **`docs/features/fin-01/index.md`.** Nhánh TASK-1360 (US-15) và TASK-1383 (US-16) cũng thêm một dòng.

## Chỗ dễ sai, chỉ ra trước

1. Lời kiểm phiên coi mọi trả lời khác 204 và 401 là "không xác định" rồi mở trang (bản thử S2). `readFailure` phải xếp mã mới vào "đã hết".
2. Nghe mã ở `send`, không ở `announceRefusal`: lời từ chối tới qua lời đổi token hoặc `bffClient` (đổi mật khẩu) không đi qua `announceRefusal`.
3. Dấu chỉ có một nguồn là bộ nhớ đệm phiên của thẻ; không giữ bản sao ở biến khác. `setSession` (đăng nhập, rời phiên) xóa cờ đã che.
4. So chuỗi `sub` với `user.id`: lệch định dạng thì mọi thẻ bị che ngay sau lần tải đầu. Test của máy chủ dùng token thật của backend; H09 chạy đầu tiên ở /release.
5. So với mọi cookie token có mặt, không chỉ `access_token` (E01, E12). Cookie không đọc được thì cho qua, backend trả 401 (R08).
6. Màn che phải thay cả khung, không ẩn bằng CSS: hộp thoại mở bằng `showModal` nằm ở lớp trên cùng (bài học E49 của US-13).
7. Reader được đặt trong effect của `RootLayout`: lời đọc đầu tiên không cần dấu, nhưng phải có test "yêu cầu ngay sau khi đăng nhập mang dấu". Màn lỗi gốc (`RouteError`) gỡ `RootLayout`: khi đó yêu cầu đi không dấu, tức không được bảo vệ chứ không hỏng.
8. Test giao diện dùng MSW nên không qua máy chủ của giao diện: mọi hành vi của phép so phải có test ở `server/session-user.test.ts` (L-007), kể cả ba loại phiên ở E11.
9. Không gắn middleware cho đăng nhập và đăng xuất; có test ghim cả hai.
10. `hooks.ts` của auth đã 123 dòng (giới hạn 150): hook mới ở file riêng.

## Bổ sung sau review vòng 1

- **Việc gồm nhiều yêu cầu** (tải nhiều tệp lên lần lượt, xuất tệp rồi mới ghi nhật ký, lưu năm tài chính sau khi tải tệp) chạy tiếp sau khi trang bị gỡ. Nếu người khác đăng nhập ngay ở thẻ đó thì yêu cầu sau sẽ mang dấu của người mới. `holdSessionUser` (`lib/session-user.ts`) giữ người bắt đầu việc; đổi người thì dừng, không gửi tiếp.
- **Đọc lại phiên mà gặp 409** không làm thẻ quên người dùng: `getSessionUser` ném lỗi này ra nên bộ nhớ đệm giữ người cũ, ô Email ở màn hình đăng nhập vẫn điền được (H05).
- **Log** thay id trong đường dẫn bằng `:id`.

## Giới hạn còn lại

- Liên kết tải tệp (6 chỗ) không được so: quyết định D, backlog #2.
- Trả lời về trễ của Đăng xuất hoặc đổi mật khẩu ở thẻ 1 (xóa cả hai cookie) tới sau khi B đã đăng nhập ở thẻ 2 thì B phải đăng nhập lại; không có gì được ghi sai tên.
- Trả lời về trễ của một lời đổi token gửi lúc cookie còn là của A có thể thay hoặc xóa cookie của B; B phải đăng nhập lại, phiên trước của B tự hết hạn. Loại hẳn thì phải khóa đăng nhập giữa các thẻ: không làm, vì chính lớp khóa đó đã sinh lỗi ở lần trước và hệ quả còn lại không sai tên người.
- Thẻ chạy bản giao diện cũ không gửi dấu nên chưa được chặn cho tới khi tải lại.
- Thẻ cũ của cùng một người có thể hiện menu và nút theo quyền cũ: backlog #1.
- Phiên của A kết thúc vì đổi vai trò rồi người khác đăng nhập thì thẻ của A hiện câu 6a chung.
- Dữ liệu của A còn trên thẻ cũ cho tới yêu cầu đầu tiên của thẻ đó (thẻ nằm nền không gửi gì); như mọi phiên đã kết thúc theo 6a.
- Đăng nhập ở một thẻ đang ở màn hình đăng nhập ghi đè cookie của phiên đang có; phiên đó không bị kết thúc mà tự hết hạn. Hành vi có sẵn.

## Ca nhiều thẻ trên Chrome thật

Một cửa sổ, hai thẻ, backend thật, qua `pw`; mỗi ca chụp cả hai thẻ.

| Ca | Case |
| --- | --- |
| Thẻ cũ bấm Lưu; điều hướng; chỉ đưa lên trước | H01, H02, H03 |
| Đăng xuất và Đăng nhập trên màn che; người trước đăng nhập lại rồi thẻ của người sau bị che | H04, H05, H06 |
| Cùng một người đăng nhập lại; chuyển pháp nhân ở thẻ khác; phiên mới ở pháp nhân khác | H07, H08, E17 |
| Thẻ của người đang đăng nhập dùng bình thường, có tải tệp lên | H09 |
| F5; Back từ trang ngoài (bộ nhớ của trình duyệt); Back và Forward ở màn che | H10, E03, E04 |
| Token truy cập hết hạn: khác người, cùng người | E01, E02 |
| Lệnh ghi đang bay; lời đổi token về trễ (cần proxy làm trễ) | E05, E15 |
| Tệp 20 MB; nhiều lời bị từ chối cùng lúc; biểu mẫu chưa lưu và hộp thoại đang mở | E06, E07, E08 |
| Thẻ cũ là người đã nghỉ việc; thẻ ở trang Đổi mật khẩu | E10, E20 |
| Thẻ đã che rồi cookie quay về đúng người; trình duyệt không còn phiên; backend không trả lời khi Đăng xuất | E18, E22, R05 |
| Tiếng Anh, cửa sổ 390; liên kết tải tệp | E19, E21 |

## Ghi chú cho /work và /release

- Sửa auth nên chạy cả e2e của backend dù backend không đổi.
- `.claude/rules/security-frontend.md` cần thêm dòng về header `x-session-user` và mã 409: file ở repo finny-claude-kit, gửi nội dung về session điều phối.
- Bản thử dùng proxy tạm và Playwright gắn header; script ở thư mục scratchpad của session, không nằm trong repo.
