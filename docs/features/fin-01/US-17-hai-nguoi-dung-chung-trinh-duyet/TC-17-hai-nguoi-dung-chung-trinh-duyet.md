Last run: 2026-12-28
Last synced: 2026-12-28

<!-- Mode: Mixed -->
<!-- Nguồn: finny-tai-lieu-ba 5f69317 docs/r0-fin-01.md mục 4.1 (luồng đăng xuất, 6a), QT-07, QT-08 d e, 4.3 3b; docs/product/release-0/fin-01/sequences.md#2-một-thao-tác-sau-khi-đăng-nhập; nhánh mới ở plan.md -->

A là Trưởng bộ phận QC (qc@mindra.vn), B là quản trị viên (quantri@mindra.vn); một cửa sổ Chrome, các thẻ chung cookie. Thẻ 1 là thẻ cũ của A. "Đổi người": ở thẻ 2, A đăng xuất rồi B đăng nhập. "Dấu": header `x-session-user`.
"Từ chối": máy chủ của giao diện trả 409 `SESSION_USER_CHANGED`, backend không nhận yêu cầu (xem log lời gọi), trả lời không có Set-Cookie. "Màn che": cả khung bị thay bằng câu 6a chung, nút Đăng nhập và nút Đăng xuất; không còn tên, menu, dữ liệu của A.
Case trên Chrome thật qua `pw` (ca nhiều thẻ): H01 đến H10, E01 đến E08, E10, E15, E17 đến E22, R05; E05 và E15 cần proxy làm trễ đứng trước backend. Case còn lại chạy bằng test của máy chủ giao diện (`server/session-user.test.ts`) hoặc test giao diện. Case phụ thuộc quyết định của story: mọi case có "màn che" (B); H07, E02, E13, E17 (A); E21 (D); R06 (E); E14 (G); ô Email của H05 (câu 2).

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Điểm vào | Yêu cầu qua máy chủ giao diện: đọc, ghi JSON, tải tệp lên, kiểm phiên, đổi token, đổi mật khẩu, đăng xuất, đăng nhập, liên kết tải tệp | 9/9 | H01, H02, H03, E06, R02, E20, H04, E09, E21 |
| Điểm vào | Thao tác ở thẻ cũ: Lưu, điều hướng, đưa thẻ lên trước, Back và Forward, trang lấy lại từ bộ nhớ, F5, Đăng xuất, Đăng nhập | 8/8 | H01, H02, H03, E04, E03, H10, H04, H05 |
| Phân vùng | Dấu: không có, khớp, khác người, sai dạng | 4/4 | E09, H09, H01, R01 |
| Phân vùng | Cookie của yêu cầu: đủ hai, chỉ refresh, không có, hai cookie khác người, không đọc được | 5/5 | H01, E01, E14, E12, R08 |
| Bảng quyết định | Người của thẻ × người và phiên trong cookie: cùng phiên; cùng người phiên mới; cùng người phiên mới ở pháp nhân khác; người khác; không còn phiên | 5/5 cột | H09, H07, E17, H01, E22 |
| Bảng quyết định | Đổi người × token truy cập còn hay hết | 4/4 cột | H01, E01, H07, E02 |
| Trạng thái × thao tác | Thẻ: đang dùng, lệch chưa phát hiện, đã che × đọc nền, điều hướng, ghi, Đăng xuất, Đăng nhập, F5, Back, thẻ khác đổi lại đúng người | 9/9 chuyển; 5/5 ô cấm (thẻ đã che không gửi gì, không tự rời, không sống lại; thẻ lệch không ghi, không đổi token) | H01 đến H06, H10, E03, E04, E18, R02 |
| Đồng thời | Lệnh ghi đang bay lúc đổi người; nhiều lời bị từ chối cùng lúc; lời đổi token về trễ; Đăng xuất lúc khóa đổi token đang bị giữ | 4/4 | E05, E07, E15, E16 |
| Biên | Tệp tải lên 20 MB (mức tối đa của ô tệp) bị từ chối trước khi đọc thân | 1/1 | E06 |
| Phụ thuộc lỗi | Backend lỗi hoặc quá giờ khi thẻ khớp; khi Đăng xuất từ màn che | 2/2 | R03, R05 |
| Phân quyền | Loại phiên: có vai trò, chưa có pháp nhân, đã nghỉ việc, mật khẩu tạm; thẻ cũ là người đã nghỉ việc | 5/5 | H09, E11, E10 |
| Hành vi giữ lại | Câu 3b khi chuyển pháp nhân ở thẻ khác; lớp CSRF và danh sách route; 6a của US-13 khi không còn cookie; xóa cookie khi backend từ chối token | 4/4 | H08, R04, E22, E14 |
| Không lộ gì | Nhật ký truy cập, log, trả lời bị từ chối | 2/2 | R06, R07 |
| Hiển thị | Màn che: tiếng Việt và tiếng Anh, cửa sổ 1280 và 390, có hộp thoại đang mở | 3/3 | H01, E19, E08 |
| Nhánh biểu đồ | Biểu đồ 2: nhánh mới "thẻ của người khác", nhánh 6a, nhánh 3b | 3/3 | H01, E22, H08 |
| Mốc thời gian, danh sách, trường nhập | Không có mốc, danh sách hay ô nhập mới (token truy cập hết hạn đã ở bảng quyết định) | — | — |
| Ngoài phạm vi | Câu đổi vai trò ở thẻ thứ hai của cùng một người; làm mới ô quyền của thẻ cùng người | — | Quyết định F (đã làm ở US-13 E62); backlog #1 |
| Câu hỏi mở | Câu và nút trên màn che; ô Email sau màn che | — | Câu 1, 2 của story (chờ duyệt để hỏi BA) |

| ID  | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | ----- | --------------------- | ---------------- | ------- | --- |
| H01 | QT-08 d | Đổi người; thẻ 1 đang ở Hồ sơ của tôi, sửa Số điện thoại, bấm Lưu | Từ chối; số điện thoại của B và của A không đổi; thẻ 1 ra màn che | PASS | [H01-buoc-1-man-che](artifacts/H01-buoc-1-man-che.png) |
| H02 | 6a | Đổi người; thẻ 1 bấm một mục menu sang trang khác | Lời kiểm phiên bị từ chối; trang đích không dựng; màn che; `lastActivityAt` của phiên B không đổi | PASS | [H02-buoc-1-dieu-huong](artifacts/H02-buoc-1-dieu-huong.png) |
| H03 | 6a | Đổi người; đưa thẻ 1 lên trước rồi mở menu tài khoản (lời đọc số đề nghị tự chạy) | Lời đọc bị từ chối; màn che hiện ngay; địa chỉ của thẻ không đổi; sau đó thẻ 1 không gửi yêu cầu nào | PASS | [H03-buoc-1-doc-nen](artifacts/H03-buoc-1-doc-nen.png) |
| H04 | Đăng xuất bước 2 | Thẻ 1 ở màn che, bấm Đăng xuất | `POST /api/auth/logout` 204; phiên của B thành Đã kết thúc; cookie bị xóa; thẻ 1 về màn hình đăng nhập không kèm câu; thẻ 2 ở thao tác kế tiếp về đăng nhập kèm câu 6a chung | PASS | [H04-buoc-1-the-1-dang-xuat](artifacts/H04-buoc-1-the-1-dang-xuat.png), [H04-buoc-2-the-2](artifacts/H04-buoc-2-the-2.png) |
| H05 | 6a | Thẻ 1 ở màn che, bấm Đăng nhập | Màn hình đăng nhập kèm câu 6a chung, ô Email là email của A, ô Mật khẩu trống; phiên của B còn, thẻ 2 dùng tiếp | PASS | [H05-buoc-1-ve-dang-nhap](artifacts/H05-buoc-1-ve-dang-nhap.png) |
| H06 | 6a | Tiếp H05: A đăng nhập lại ở thẻ 1 | Thẻ 1 vào trang đã mở trước đó dưới tên A; thẻ 2 (B) ở thao tác kế tiếp ra màn che, lệnh ghi của thẻ 2 không lưu | PASS | [H06-buoc-1-the-2-bi-che](artifacts/H06-buoc-1-the-2-bi-che.png) |
| H07 | QT-07 f | Cùng một người: ở thẻ 2 A đăng xuất rồi A đăng nhập lại; thẻ 1 bấm Lưu rồi điều hướng | Lưu được dưới tên A; không màn che, không về đăng nhập | PASS | [H07-buoc-1-cung-nguoi](artifacts/H07-buoc-1-cung-nguoi.png) |
| H08 | 3b | Một người, hai thẻ; thẻ 2 chuyển pháp nhân; thẻ 1 bấm Lưu | Câu 3b, dữ liệu giữ trên biểu mẫu, không màn che | PASS | [H08-buoc-1-cau-3b](artifacts/H08-buoc-1-cau-3b.png) |
| H09 | QT-07 f | Thẻ 2 của B sau khi đổi người: điều hướng, Lưu, tải một tệp lên | Mọi yêu cầu đi qua; không lời nào bị từ chối | PASS | [H09-buoc-1-the-cua-B-dung-binh-thuong](artifacts/H09-buoc-1-the-cua-B-dung-binh-thuong.png) |
| H10 | 6a | Đổi người; F5 ở thẻ 1 (chưa bị che) | Thẻ vào dưới tên B: tên, menu, dữ liệu của B; không còn gì của A | PASS | [H10-buoc-1-tai-lai](artifacts/H10-buoc-1-tai-lai.png) |
| E01 | QT-08 d | Đổi người; xóa cookie `access_token` (token truy cập hết hạn); thẻ 1 bấm Lưu | Từ chối nhờ cookie refresh; không có lời đổi token; hai cookie của B không đổi; thẻ 2 sau đó tự đổi token và dùng tiếp | PASS |  |
| E02 | QT-07 f | Cùng một người đăng nhập lại ở thẻ 2; xóa cookie `access_token`; thẻ 1 bấm Lưu | 401, đổi token 204, gửi lại 200; lưu dưới tên A | PASS |  |
| E03 | 6a | Thẻ 1 rời sang một trang ngoài (trang cũ nằm trong bộ nhớ của trình duyệt); đổi người ở thẻ 2; bấm Back ở thẻ 1 | Trang cũ không hiện lại lúc nào; màn che | PASS | [E03-buoc-1-back-tu-trang-ngoai](artifacts/E03-buoc-1-back-tu-trang-ngoai.png) |
| E04 | 6a | Thẻ 1 ở màn che; bấm Back rồi Forward | Vẫn màn che; không yêu cầu nào được gửi | PASS | [E04-buoc-1-back-forward](artifacts/E04-buoc-1-back-forward.png) |
| E05 | QT-08 d | Lệnh ghi của thẻ 1 đã tới backend, trả lời về trễ 9 giây; trong lúc đó việc đổi người xong ở thẻ 2. Làm lại với lệnh ghi chưa kịp tới backend | Lệnh đã tới backend: lưu dưới tên A, trả lời tới thẻ 1 không bị bỏ; yêu cầu kế tiếp bị từ chối, ra màn che. Chưa tới backend: phiên của A đã đăng xuất nên không lưu gì, thẻ 1 ra màn che. Cả hai lần dữ liệu của B không đổi | PASS | [E05-buoc-1-lenh-ghi-dang-bay](artifacts/E05-buoc-1-lenh-ghi-dang-bay.png) |
| E06 | QT-08 d | Đổi người; thẻ 1 tải lên một tệp 20 MB | Từ chối, trình duyệt đọc được 409 (không phải lỗi mạng); backend không nhận tệp; màn che | PASS |  |
| E07 | 6a | Đổi người; ở thẻ 1 ba lời đọc và một lệnh ghi bị từ chối cùng lúc | Màn che dựng một lần; không thông báo nổi, không màn lỗi nào khác; không có vòng lặp yêu cầu | PASS |  |
| E08 | 6a | Thẻ 1 có biểu mẫu chưa lưu và một hộp thoại đang mở; đổi người; đưa thẻ 1 lên trước | Màn che thay cả khung, hộp thoại không còn chắn màn hình; bấm Đăng xuất không hỏi "Dữ liệu chưa lưu sẽ mất" | PASS | [E08-buoc-1-hop-thoai](artifacts/E08-buoc-1-hop-thoai.png) |
| E09 | QT-07 f | Cookie là của B; yêu cầu không có dấu: thẻ chạy bản cũ gửi lệnh ghi, lần tải trang đầu đọc GET /auth/me, đăng nhập | Đi qua như trước: không 409, không 400 | PASS |  |
| E10 | 6a | Thẻ 1 là của người đã nghỉ việc (chỉ có Hồ sơ của tôi); B đăng nhập ở thẻ 2; thẻ 1 điều hướng | Màn che; nút Đăng xuất chạy như H04 | PASS | [E10-buoc-1-nguoi-da-nghi-viec](artifacts/E10-buoc-1-nguoi-da-nghi-viec.png) |
| E11 | QT-07 f | Ba loại phiên dùng bình thường, có dấu: chưa có pháp nhân đang làm việc, đã nghỉ việc, mật khẩu tạm | Không lời nào bị từ chối vì dấu; mọi hành vi như trước | PASS |  |
| E12 | QT-08 d | Hai cookie khác người (access của A, refresh của B); gửi với dấu A, rồi với dấu B | Cả hai lần đều bị từ chối | PASS |  |
| E13 | QT-07 f | Cookie của một phiên khác nhưng cùng `sub` với dấu | Chuyển tiếp như trước | PASS |  |
| E14 | G | Yêu cầu không mang cookie phiên nào gửi lời đổi token; rồi một yêu cầu mang cookie refresh bị backend từ chối | Lần đầu: 401, trả lời không có Set-Cookie; lần hai: 401 kèm lệnh xóa cookie như trước | PASS |  |
| E15 | G | Lời đổi token của thẻ 1 (cookie của A) bị làm trễ, trả lời về sau khi B đã đăng nhập ở thẻ 2 | Giới hạn đã biết: cookie của B bị thay; thẻ 2 ở thao tác kế tiếp ra màn che hoặc về đăng nhập; không lệnh ghi nào lưu dưới tên khác với người hiện trên thẻ gửi | PASS | [E15-buoc-1-the-2](artifacts/E15-buoc-1-the-2.png) |
| E16 | Đăng xuất | Lời đổi token của một thẻ khác đang treo (giữ khóa `auth-refresh`); bấm Đăng xuất ở thẻ 1 | `POST /api/auth/logout` được gửi ngay, không chờ khóa | PASS |  |
| E17 | 3b | Cùng một người đăng nhập lại ở thẻ 2, phiên mới ở pháp nhân khác; thẻ 1 bấm Lưu | Câu 3b như trước, không màn che | PASS |  |
| E18 | 6a | Thẻ 1 ở màn che; ở thẻ 2 B đăng xuất rồi A đăng nhập lại | Thẻ 1 vẫn ở màn che tới khi người dùng bấm; F5 thì vào dưới tên A | PASS | [E18-buoc-1-van-man-che](artifacts/E18-buoc-1-van-man-che.png) |
| E19 | 6a | Màn che với giao diện tiếng Anh, cửa sổ rộng 390 | Câu 6a chung bằng tiếng Anh, hai nút đủ chỗ, không tràn | PASS | [E19-buoc-1-tieng-anh-390](artifacts/E19-buoc-1-tieng-anh-390.png) |
| E20 | QT-08 d | Thẻ 1 ở trang Đổi mật khẩu; đổi người; gửi biểu mẫu | Lời đổi mật khẩu bị từ chối; mật khẩu và số lần nhập sai của B không đổi; màn che | PASS |  |
| E21 | D | Thẻ 1 chưa bị che, có liên kết tải tệp; đổi người; bấm liên kết | Giới hạn đã biết: yêu cầu không mang dấu, backend xét theo quyền của B (có quyền thì tải được, không thì 403); không có gì được ghi | PASS |  |
| E22 | 6a | Thẻ 1 ở màn che, trình duyệt không còn phiên (B đã đăng xuất ở thẻ 2); bấm Đăng xuất, và ở lần thử khác bấm Đăng nhập | Đăng xuất: 204, về màn hình đăng nhập; Đăng nhập: về màn hình đăng nhập kèm câu 6a chung | PASS |  |
| R01 | QT-08 d | Dấu sai dạng (không phải UUID) | 400 `VALIDATION_FAILED`, không chuyển tiếp | PASS |  |
| R02 | QT-08 d | `POST /api/auth/refresh` với dấu A, cookie refresh của B | Từ chối; backend không nhận lời đổi token; không có Set-Cookie | PASS |  |
| R03 | QT-07 f | Thẻ khớp; backend trả 500, rồi quá giờ | 500 và 504 như trước; không màn che, không về đăng nhập | PASS |  |
| R04 | QT-08 d | Dấu khớp, rồi không có dấu, trên: lệnh ghi không phải JSON; multipart thiếu `x-company-id`; route /auth ngoài danh sách | 415, 415, 404 như trước: lớp CSRF và danh sách route không nới; cùng ba yêu cầu với dấu lệch thì bị từ chối, cũng không chuyển tiếp | PASS |  |
| R05 | Đăng xuất | Thẻ 1 ở màn che, backend không trả lời; bấm Đăng xuất | Cookie vẫn bị xóa, về màn hình đăng nhập | PASS | [R05-buoc-1-backend-khong-tra-loi](artifacts/R05-buoc-1-backend-khong-tra-loi.png) |
| R06 | QT-34 h | Sau H01 và H02 | Nhật ký truy cập không có dòng mới của A hay B; log của máy chủ giao diện có dòng `session.user_changed`, không chứa email, token; id trong đường dẫn thay bằng `:id` | PASS |  |
| R07 | QT-08 d | `GET` một danh sách với dấu A, cookie của B, gọi thẳng máy chủ giao diện | Từ chối; trả lời không chứa dữ liệu nào của B | PASS |  |
| R08 | 6a | Cookie không đọc được `sub` (không phải JWT), kèm dấu | Chuyển tiếp; backend trả 401; đường 6a như trước | PASS |  |
