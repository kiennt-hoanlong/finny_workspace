# TC-16: so phiên bản khi sửa tham số, lựa chọn của Tổng giám đốc, lựa chọn chính sách

Last run: 2026-12-28, tất cả case PASS (e2e backend, test frontend, 7 case trên Chrome)
Last synced: 2026-12-28

<!-- Mode: Mixed (Integration cho e2e backend và test frontend; Browser với hai phiên thật) -->
<!-- Nguồn: FIN-02 mục 2.3 dòng 6 bản BA mới nhất, MSG-CHUNG-02, 03, 09; uc-4-07; sequences.md#9, #10 -->

Dữ liệu chung: pháp nhân Hoàn Long (HL). KTT1, KTT2: hai Kế toán trưởng ở HL (có ô Đổi chính sách). TGĐ1, TGĐ2: hai Tổng giám đốc của HL. P là tham số Hạn khóa kỳ, P2 là Hạn điền ngày phát hành; N là lựa chọn Số ngày nhắc lại; X là lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng" (cài đặt: Bật). K, K2 là hai lựa chọn chính sách không cố định của năm 2027 đã áp dụng, chưa có bút toán.
"Phiên bản" là `updatedAt` mà lần đọc trả về, `null` khi pháp nhân chưa có dòng. "Bị từ chối 02" nghĩa là: 409, mã `...CHANGED`, `mentions` nêu bản ghi, họ tên, vai trò, giờ của dòng nhật ký; giá trị trong database không đổi, không thêm dòng nhật ký, không thêm thông báo. "Bị từ chối 03": như vậy với mã `...CHANGED_BY_YOU`, `mentions` nêu bản ghi và giờ.
Case Trình duyệt chạy bằng hai phiên thật: hai profile trình duyệt riêng qua `.claude/bin/pw`, mỗi phiên một người.

| Kỹ thuật | Đối tượng | Case |
| --- | --- | --- |
| Phân vùng | Loại bản ghi: tham số lưu ngay; tham số gửi duyệt; lựa chọn của Tổng giám đốc; lựa chọn chính sách; hồ sơ của hạng mục | H01, H06, H09, H11, H14 |
| Phân vùng | Phiên bản lúc mở: null (chưa có dòng); có dòng; thiếu; sai dạng; có giá trị khi chưa có dòng | H01, H02, R01, R04, R05 |
| Bảng quyết định | Ai lưu trước: người khác; chính mình; người xác nhận đề nghị; người có nhiều vai trò; không có dòng nhật ký | H01, H03, H07, E05, E06 |
| Bảng quyết định | Phiên bản cũ gặp cùng lúc với: đề nghị chờ; thiếu quyền; giá trị ngoài khoảng; năm đã khóa | E07, R06, R07, R08 |
| Chuyển trạng thái | Đề nghị: chờ, đã xác nhận, bị từ chối, đã rút | E07, H07, E08 |
| Đồng thời | Hai lệnh cùng phiên bản gửi cùng lúc, mỗi loại bản ghi | E01, E02, E03, E04 |
| Điểm vào | API; hộp sửa; hộp gửi Tổng giám đốc; hai phiên trình duyệt; hai thẻ một phiên | H01, H16, H18, H19, H20 |
| Trạng thái màn hình | Danh sách tải lại khi hộp đang mở; tải lại trang rồi lưu lại | H17, E11, E10 |
| Ngoài phạm vi | MSG-CHUNG-10 (ba loại không xóa được); tài khoản, dự án, loại tiền, nguồn tiền, loại chứng từ, quy tắc đánh số, quy chế; hộp Khóa kỳ | — |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | 2.3 dòng 6, QT-82 | e2e. X Tắt, HL chưa có dòng của P. KTT1 và KTT2 đọc (phiên bản null). KTT1 lưu 15, rồi KTT2 lưu 10, cả hai gửi phiên bản null | KTT1: 200. KTT2: bị từ chối 02, nêu P, tên KTT1, vai trò Kế toán trưởng; giá trị vẫn 15 | PASS | |
| H02 | 2.3 dòng 6 | e2e. Tiếp H01, cả hai đọc lại (phiên bản t1). KTT2 lưu 12, rồi KTT1 lưu 18 với t1 | KTT2: 200. KTT1: bị từ chối 02 nêu KTT2; giá trị vẫn 12 | PASS | |
| H03 | 2.3 dòng 6, MSG-CHUNG-03 | e2e. KTT1 đọc P (t), lưu 14, rồi gửi lần nữa vẫn với t | Lần hai bị từ chối 03; giá trị 14 | PASS | |
| H04 | 2.3 dòng 6 | e2e. KTT1 lưu P với đúng phiên bản vừa đọc; đọc lại; lưu tiếp với phiên bản mới | Hai lần đều 200; mỗi lần phiên bản trả về khác lần trước | PASS | |
| H05 | 2.3 dòng 6 | e2e. GET /control-settings trước và sau lần lưu đầu tiên của P và của N | Trước: `updatedAt` null ở cả hai nhóm. Sau: P và N có `updatedAt`, mục chưa đổi vẫn null | PASS | |
| H06 | QT-82 e | e2e. X Bật. KTT1 và KTT2 đọc P (v0). KTT1 gửi đề nghị, TGĐ1 xác nhận. KTT2 gửi đề nghị với v0 | KTT2 bị từ chối 02; không có đề nghị mới, tệp bằng chứng của KTT2 chưa bị gắn | PASS | |
| H07 | QT-82 e | e2e. Tiếp H06, TGĐ1 đổi X sang Tắt. KTT2 lưu ngay P với v0 | Bị từ chối 02 nêu TGĐ1 (người xác nhận), vai trò Tổng giám đốc, giờ xác nhận; giá trị là của đề nghị đã xác nhận | PASS | |
| H08 | QT-85 | e2e. Sau H01 đếm trong database | `audit_logs` có đúng một dòng Đổi chính sách của P ở HL, do KTT1 ghi; `company_control_settings` có đúng một dòng của P; không có thông báo nào ứng với lần lưu của KTT2 | PASS | |
| H09 | QT-88 | e2e. TGĐ1 và TGĐ2 đọc N (null). TGĐ1 lưu 7, rồi TGĐ2 lưu 3 với null | TGĐ2 bị từ chối 02 nêu N, TGĐ1, Tổng giám đốc; giá trị 7; một dòng nhật ký | PASS | |
| H10 | QT-88, MSG-CHUNG-03 | e2e. TGĐ1 đọc X, lưu Tắt, rồi lưu Bật với phiên bản cũ | Bị từ chối 03; X vẫn Tắt | PASS | |
| H11 | Lựa chọn bước 4, 5 | e2e. KTT1 và KTT2 đọc năm 2027 (K có phiên bản t0). KTT1 lưu K, rồi KTT2 lưu K với t0 | KTT2 bị từ chối 02, `mentions` nêu K, 2027, KTT1, vai trò, giờ; K giữ giá trị của KTT1; nhật ký chỉ thêm một dòng | PASS | |
| H12 | Lựa chọn bước 4, 5, MSG-CHUNG-03 | e2e. KTT1 lưu K, rồi lưu lần nữa với phiên bản cũ | Bị từ chối 03 nêu K, 2027, giờ | PASS | |
| H13 | Lựa chọn bước 4 | e2e. GET năm 2027 đã áp dụng và năm 2028 chưa áp dụng | Năm đã áp dụng: mỗi lựa chọn có `updatedAt`. Năm chưa áp dụng: `updatedAt` null | PASS | |
| H14 | UC 4.8, hồ sơ | e2e. KTT1 và KTT2 đọc hạng mục VP. KTT1 lưu, chỉ đổi tên một dòng hồ sơ bắt buộc. KTT2 lưu với phiên bản lúc đọc | KTT2 bị từ chối, mã `EXPENSE_ITEM_CHANGED` nêu VP và KTT1; dòng hồ sơ là của KTT1 | PASS | |
| H15 | MSG-CHUNG-02, 03 | Test frontend. Dựng câu từ `mentions` cho bốn mã mới (tham số và lựa chọn của Tổng giám đốc chung hai mã, chữ chọn theo khóa), có vai trò và không có vai trò, tiếng Việt và tiếng Anh | Đúng mẫu MSG-CHUNG-02, 03; loại bản ghi: "Tham số <tên>", "Lựa chọn của Tổng giám đốc <tên>", "Lựa chọn chính sách <tên> năm <năm>"; vai trò đã dịch; giờ dạng hh:mm dd/mm/yyyy | PASS | |
| H16 | 2.3 dòng 6 | Test frontend. Hộp Sửa tham số (X Tắt) và hộp Sửa lựa chọn của Tổng giám đốc: bấm Lưu | Lệnh gửi có `expectedUpdatedAt` bằng `updatedAt` của dòng lúc mở, kể cả null; máy chủ trả mã `...CHANGED` thì hộp còn mở, hiện câu báo, không hiện toast | PASS | |
| H17 | 2.3 dòng 6 | Test frontend. Mở hộp Sửa lựa chọn chính sách, cho query năm tải lại với `updatedAt` mới, bấm Lưu | Lệnh gửi mang phiên bản lúc mở hộp, không phải phiên bản mới | PASS | |
| H18 | QT-82 e | Test frontend. X Bật: Lưu, hộp Gửi Tổng giám đốc xác nhận, bấm Gửi, máy chủ trả `CONTROL_SETTING_CHANGED` | Lệnh gửi có phiên bản lúc mở hộp sửa; hộp gửi hiện câu MSG-CHUNG-02 | PASS | |
| H19 | 2.3 dòng 6 | Trình duyệt, hai phiên KTT1 và KTT2, X Tắt, P chưa từng đổi. Cả hai mở Sửa P. KTT1 lưu 15. KTT2 nhập 10, lý do, Lưu | Hộp của KTT2 còn mở, hiện "Tham số Hạn khóa kỳ đã được <KTT1>, Kế toán trưởng, đổi lúc <giờ>. Hãy tải lại trang để xem bản mới nhất"; tải lại thấy 15 | PASS | artifacts/H19-buoc-3-cau-bao-nguoi-khac-doi.png, artifacts/H19-buoc-4-tai-lai-thay-gia-tri-moi.png |
| H20 | MSG-CHUNG-03 | Trình duyệt, KTT1 hai thẻ. Cả hai thẻ mở Sửa P. Thẻ một lưu. Thẻ hai lưu | Thẻ hai hiện câu MSG-CHUNG-03 nêu P và giờ | PASS | artifacts/H20-buoc-2-chinh-minh-o-the-khac.png |
| H21 | QT-82 e | Trình duyệt, ba phiên KTT1, KTT2, TGĐ1, X Bật. KTT2 mở Sửa P. KTT1 gửi đề nghị, TGĐ1 xác nhận. KTT2 Lưu, điền lý do, Gửi | Hộp gửi hiện MSG-CHUNG-02 nêu TGĐ1; màn Đề nghị không có đề nghị của KTT2 | PASS | artifacts/H21-buoc-3-cau-bao-neu-tong-giam-doc.png |
| H22 | QT-88 | Trình duyệt, TGĐ1 hai thẻ (có TGĐ2 thì thêm một lượt hai phiên). Mở Sửa N ở cả hai, lưu lần lượt | Thẻ sau hiện MSG-CHUNG-03 (hai phiên: MSG-CHUNG-02 nêu "Lựa chọn của Tổng giám đốc Số ngày nhắc lại") | PASS | artifacts/H22-buoc-2-chinh-minh-o-the-khac.png |
| H23 | Lựa chọn bước 4, 5 | Trình duyệt, hai phiên KTT1 và KTT2. Cả hai mở Sửa K của năm 2027. KTT1 lưu. KTT2 lưu | KTT2 thấy MSG-CHUNG-02 nêu "Lựa chọn chính sách <tên K> năm 2027"; tải lại thấy giá trị của KTT1 | PASS | artifacts/H23-buoc-3-lua-chon-chinh-sach.png |
| E01 | 2.3 dòng 6, đồng thời | e2e. X Tắt, P chưa có dòng. KTT1 và KTT2 gửi cùng lúc hai lệnh lưu P, cùng phiên bản null | Đúng một lệnh 200, lệnh kia bị từ chối 02; một dòng trong bảng, một dòng nhật ký | PASS | |
| E02 | 2.3 dòng 6, đồng thời | e2e. Như E01 khi P đã có dòng, cùng phiên bản t | Như E01 | PASS | |
| E03 | QT-88, đồng thời | e2e. TGĐ1 và TGĐ2 gửi cùng lúc hai lệnh lưu N, cùng phiên bản | Như E01 | PASS | |
| E04 | Lựa chọn bước 5, đồng thời | e2e. KTT1 và KTT2 gửi cùng lúc hai lệnh lưu K, cùng phiên bản | Đúng một lệnh 200, lệnh kia bị từ chối 02; nhật ký thêm một dòng | PASS | |
| E05 | MSG-CHUNG-02 | e2e và test frontend. Người lưu trước giữ hai vai trò ở HL | `mentions` để trống vai trò; câu hiện không có vế vai trò | PASS | |
| E06 | MSG-CHUNG-02 | e2e và test frontend. Dòng của P có trong bảng nhưng không có dòng nhật ký (ghi thẳng database). KTT1 lưu với phiên bản cũ | 409 mã `CONTROL_SETTING_CHANGED`, tên để trống, giờ là `updatedAt` của dòng; màn hình hiện câu chung "Dữ liệu đã được người khác thay đổi" | PASS | |
| E07 | FIN-21 4.9 1d | e2e. P có đề nghị đang chờ. KTT2 gửi đề nghị với phiên bản cũ; rồi TGĐ1 đổi X sang Tắt và KTT2 lưu ngay với phiên bản cũ | Lần gửi: `APPROVAL_ALREADY_PENDING` như trước. Lần lưu ngay: `APPROVAL_TARGET_LOCKED` (MSG-CHUNG-09). Không lần nào trả mã `...CHANGED` | PASS | |
| E08 | QT-82 e | e2e. KTT2 đọc P (v0). KTT1 gửi đề nghị; một lượt TGĐ1 từ chối, một lượt KTT1 rút. KTT2 gửi hoặc lưu với v0 | 200: tham số chưa hề đổi nên phiên bản còn đúng | PASS | |
| E09 | 2.3 dòng 6 | e2e. KTT1 lưu P. KTT2 lưu P2 với phiên bản của P2; KTT1 lưu K, KTT2 lưu K2 với phiên bản của K2 | Cả hai 200: so theo từng bản ghi | PASS | |
| E10 | 2.3 dòng 6 | e2e. Sau khi bị từ chối 02, KTT2 đọc lại rồi lưu với phiên bản mới | 200 | PASS | |
| E11 | 2.3 dòng 6 | Trình duyệt, hai phiên. KTT2 mở Sửa P. KTT1 lưu P. KTT2 chuyển sang cửa sổ khác rồi quay lại cho danh sách tải lại (bảng phía sau hiện giá trị mới), rồi Lưu. Làm lại với hộp Sửa lựa chọn chính sách | Cả hai hộp: bị từ chối, hiện MSG-CHUNG-02; không ghi đè | PASS | artifacts/E11-buoc-3-tham-so-danh-sach-da-tai-lai.png, artifacts/E11-buoc-4-lua-chon-danh-sach-da-tai-lai.png |
| E12 | Lựa chọn bước 5 | e2e. KTT1 lưu K, sau đó lưu K2. KTT2 lưu K với phiên bản cũ | Câu báo nêu giờ KTT1 lưu K, không phải giờ lưu K2 | PASS | |
| E13 | QT-88 3b | e2e. P có đề nghị chờ. TGĐ1 lưu N với đúng phiên bản | 200, đề nghị vẫn chờ (hành vi cũ giữ nguyên) | PASS | |
| E14 | MSG-CHUNG-02 | Trình duyệt, giao diện tiếng Anh, lặp H19 | Câu tiếng Anh đủ tên tham số, họ tên, vai trò, giờ | PASS | artifacts/E14-buoc-1-cau-bao-tieng-anh.png |
| E15 | Lựa chọn bước 3, 4 | Test frontend. Năm 2027 chưa áp dụng, KTT2 mở Sửa K. KTT1 bấm Áp dụng cho năm, danh sách của KTT2 tải lại. KTT2 bấm Lưu | Không gửi lệnh ghi; hộp còn mở, hiện "Năm này đã áp dụng lựa chọn chính sách. Hãy tải lại trang để xem bản mới nhất" | PASS | |
| E16 | Lựa chọn bước 3, 5 | e2e. KTT1 áp dụng năm 2027, chưa ai sửa K. KTT2 lưu K với một phiên bản cũ hơn | Bị từ chối 02, nêu KTT1 là người áp dụng năm | PASS | |
| E17 | QT-82 e, đồng thời | e2e. P có đề nghị chờ, X vừa Tắt. TGĐ1 xác nhận đề nghị cùng lúc KTT2 lưu ngay P với phiên bản đọc trước đó; lặp 8 lượt, lệch giờ gửi dần, lượt đầu P chưa có dòng | Xác nhận: 200. KTT2: 409, `APPROVAL_TARGET_LOCKED` hoặc bị từ chối 02 tùy lệnh nào tới trước, không bao giờ 200. Giá trị cuối là của đề nghị, nhật ký thêm đúng một dòng do TGĐ1 ghi, khớp giá trị cuối | PASS | |
| R01 | 2.3 dòng 6 | e2e. Gửi lệnh lưu P, lưu N, lưu K không có `expectedUpdatedAt` (như bản frontend cũ còn mở) | 400 cả ba; không lưu, không nhật ký, không đề nghị | PASS | |
| R02 | 2.3 dòng 6 | e2e. Như R01 trên luồng gửi duyệt (X Bật) | 400; không có đề nghị | PASS | |
| R03 | 2.3 dòng 6 | e2e. Lưu K với `expectedUpdatedAt` null | 400 | PASS | |
| R04 | 2.3 dòng 6 | e2e và test DTO. `expectedUpdatedAt` là `2026-W52-1`, số, chuỗi rỗng | 400, trường bị nêu là `expectedUpdatedAt` | PASS | |
| R05 | 2.3 dòng 6 | e2e. P chưa có dòng, gửi một `expectedUpdatedAt` có giá trị | 400; không lưu | PASS | |
| R06 | QT-63 | e2e. Người không có ô Đổi chính sách lưu P và K với phiên bản cũ; người không phải Tổng giám đốc lưu N với phiên bản cũ | 403 như trước (`CEO_OPTION_NOT_CEO` cho N); câu trả lời không nêu ai đã đổi | PASS | |
| R07 | Tham số 3a | e2e. Lưu P với giá trị ngoài khoảng và phiên bản cũ | `CONTROL_VALUE_OUT_OF_RANGE` như trước | PASS | |
| R08 | Lựa chọn 5b | e2e. Năm 2027 đã có bút toán ghi sổ; lưu K với phiên bản cũ | `POLICY_YEAR_LOCKED` như trước | PASS | |
| R09 | UC 4.7 | e2e. Chạy lại toàn bộ control-settings.e2e-spec, accounting-policies.e2e-spec, accounting-policies-lock.e2e-spec sau khi các lệnh ghi kèm phiên bản | Mọi case cũ còn đạt | PASS | |

## Ghi chú lần chạy 2026-12-28

- Bảy case Trình duyệt chạy trên Chrome với máy chủ, Postgres và Redis thật, ba người đăng nhập ở ba profile riêng.
- H19: người lưu trước chỉ giữ một vai trò thì câu nêu vai trò; người lưu trước giữ hai vai trò (Kế toán và Kế toán trưởng) thì câu bỏ phần vai trò, đúng cách các danh mục khác đang làm (`change-actor.ts`).
- H21: bước Tổng giám đốc xác nhận gọi qua API, hai bước còn lại làm trên màn hình.
- H22: trên trình duyệt chỉ chạy hai thẻ của một Tổng giám đốc; hai Tổng giám đốc cùng sửa kiểm bằng e2e.
