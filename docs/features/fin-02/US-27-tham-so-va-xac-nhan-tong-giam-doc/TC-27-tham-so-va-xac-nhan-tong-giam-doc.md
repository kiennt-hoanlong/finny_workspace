# TC-27: tham số kiểm soát và xác nhận của Tổng giám đốc (V3, V4, V5, V13, V16, V17, V19, V27, T5)

Last run: 2026-12-28 (PR A: 45 case PASS, 7 case chạy trên Chrome; PR B: 17 case PASS, E01 và E02 chạy thêm trên Chrome)
Last synced: 2026-12-28

<!-- Mode: Mixed (Integration cho e2e backend và test frontend; Browser cho các case ghi "Trình duyệt") -->
<!-- Nguồn: uc-4-07 (Tham số bước 3, 3b, 4a, 4c; 4a; Lựa chọn của Tổng giám đốc 2a), QT-83 c, c2, FIN-01 QT-16.2 a, mục 2.3 dòng 9, FIN-21 4.9 bước 5, 6e, Bảng 4.9b dòng 10, UC 4.16 bước 1, sequences.md#10 -->

Dữ liệu chung: pháp nhân Hoàn Long (HL) đang hoạt động, Mindra (MD) dùng cho case ngừng hoạt động. KTT: Kế toán trưởng có ô Đổi chính sách. XEM: người chỉ có ô Xem FIN-02. TGĐ: Tổng giám đốc của pháp nhân. P: tham số Hạn khóa kỳ. X: lựa chọn "Tổng giám đốc xác nhận khi đổi ngưỡng".
"Câu 08" là MSG-CHUNG-08 có tên pháp nhân. "Câu 02 của X" là MSG-CHUNG-02 nêu lựa chọn X, người đổi, giờ (câu `stale.ceoOption.*` của US-16). Câu báo ghi bằng mã, nguyên văn ở nguồn.
Story chia hai PR. PR B gồm V13 (H05, H06, E01, E02, E03, E10, E11, E23, E24, R20) và câu của máy chủ cho lý do quá dài (E25, E26, R21 đến R25). H08, H09, R08, R09 và các case V13 viết theo đề xuất ở plan.md, mục "Cách làm đã chọn khi đặc tả không nói"; chủ dự án trả lời khác thì sửa case và code.
Test: `finny_fe/src/pages/accounting-policies-controls.test.tsx`, `accounting-policies-page.test.tsx`, `cash-sources-page.test.tsx`, `ceo-approvals-page.test.tsx`; `accounting-policies-versions.test.tsx`; `finny_be/test/control-settings.e2e-spec.ts`, `control-settings-versions.e2e-spec.ts`, `accounting-policies.e2e-spec.ts`; `finny_be/src/modules/control-settings/control-settings.service.spec.ts`.

| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Trạng thái × thao tác | Đề nghị tham số (Chờ, Đã xác nhận, Từ chối, Đã rút) × Rút đề nghị từ màn tham số | 1/1 chuyển, 3/3 ô cấm | H01, R01, R02, R03 |
| Bảng quyết định | Nút Sửa của tham số: quyền Đổi chính sách × đang chờ × pháp nhân hoạt động | 6/6 cột | H02, H03, R04, R05, R06, R07 |
| Bảng quyết định | Nút Sửa của lựa chọn Tổng giám đốc: là TGĐ × pháp nhân hoạt động | 4/4 cột | H04, R08, R09, R10 |
| Bảng quyết định | Nút Rút đề nghị của tham số: người gửi × pháp nhân hoạt động | 4/4 cột | H01, R05, R11, R13 |
| Phân quyền | Lệnh gửi thẳng ở pháp nhân ngừng hoạt động: đổi tham số, đổi lựa chọn TGĐ, rút đề nghị | 3/3 | R14, R15, R16 |
| Bảng quyết định | V13: dạng hộp lúc mở (Bật, Tắt) × X lúc lưu (Bật, Tắt) | 4/4 cột | H05, H06, E01, E02 |
| Biên | Lý do gửi thẳng máy chủ: 1.000 và 1.001 ký tự ở đổi tham số (X Tắt), sửa lựa chọn chính sách, Áp dụng cho năm; 501 và 1.001 ở đổi tham số (X Bật) | đủ | E25, E26, R21, R22, R23 |
| Đồng thời | TGĐ đổi X cùng lúc KTT lưu tham số | 1/1 | E03 |
| Phân vùng | Mở bản ghi đích theo loại bản ghi: tham số; nguồn tiền Đang dùng, Chờ xác nhận, Ngừng dùng, đã xóa hoặc không thấy | 5/5 | H07, H08, E04, E05, E14 đến E22 |
| Phân vùng | Câu 4a theo loại và trạng thái yêu cầu: tham số Từ chối; tham số trạng thái khác; loại khác Từ chối | 3/3 | H09, E06, E07 |
| Biên | Ô Lý do: 1.000 và 1.001 ký tự (dán vào ô; lọt qua ô), ở hộp tham số và hộp lựa chọn chính sách | 6/6 | E08, E12, R17, E09, E13, R18 |
| Phân vùng | Ô Lý do: nhiều dòng (Enter xuống dòng, không lưu) | 2/2 | H10, H11 |
| Điểm vào | API; màn Chính sách kế toán; chi tiết yêu cầu; danh sách nguồn tiền; trình duyệt thật | 5/5 | R14, H02, H07, H08, H12 |
| Mốc thời gian, phụ thuộc bên ngoài, danh sách phân trang | không có trong phạm vi | — | — |
| Ngoài phạm vi | Câu 08 của hộp Khóa kỳ; hộp hỏi rời biểu mẫu; hộp gửi (500 ký tự); nút Rút đề nghị của nguồn tiền ở pháp nhân ngừng hoạt động (R12, N7, ngoài Release 0); yêu cầu của pháp nhân khác pháp nhân đang làm việc | — | `out_of_scope` của story |
| Câu hỏi mở | X đổi giữa lúc mở và lúc lưu; danh sách nguồn tiền Ngừng dùng khi mở từ yêu cầu; nơi hiện câu 4a; nút Sửa của lựa chọn TGĐ ở pháp nhân ngừng hoạt động | — | Câu 1, 2, 3, 5 của story |

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả | Ảnh |
| --- | --- | --- | --- | --- | --- |
| H01 | Tham số 4c | Test frontend. KTT có đề nghị P đang chờ, bấm Rút đề nghị | Câu 4c hiện, dòng P hết chờ, có lại nút Sửa (không đổi so với trước) | PASS (test tự động, 28/12/2026) | |
| H02 | 4a, T5 | Test frontend. XEM mở thẻ Lựa chọn chính sách, P không có đề nghị và P2 đang chờ | Cả hai dòng tham số không có nút Sửa, không có nút Rút; cột giá trị chờ và trạng thái vẫn hiện | PASS (test tự động, 28/12/2026) | |
| H03 | Tham số 3b | Test frontend. KTT (không phải người gửi) xem P đang chờ | Nút Sửa tắt kèm câu 3b; không có nút Rút | PASS (test tự động, 28/12/2026) | |
| H04 | Lựa chọn TGĐ 2a | Test frontend. HL hoạt động: TGĐ và KTT xem nhóm lựa chọn của TGĐ | TGĐ: nút Sửa bật. KTT: nút Sửa tắt kèm câu 2a (không đổi) | PASS (test tự động, 28/12/2026) | |
| H05 | Tham số bước 3 | e2e. X Tắt lúc đọc và lúc lưu; KTT lưu P kèm phiên bản của P và của X | 200, giá trị đổi, một dòng nhật ký | PASS (test tự động, 28/12/2026) | |
| H06 | Tham số bước 3 | e2e. X Bật lúc đọc và lúc gửi; KTT gửi P kèm lý do, tệp, phiên bản của P và của X | 200, một đề nghị chờ có tệp; giá trị cũ còn dùng | PASS (test tự động, 28/12/2026) | |
| H07 | V16, FIN-21 bước 5 | Test frontend. Mở chi tiết yêu cầu Đổi tham số kiểm soát, đọc đường dẫn Mở bản ghi đích | Đường dẫn tới Chính sách kế toán, thẻ Lựa chọn chính sách; trang ở đường dẫn đó mở nhóm Tham số kiểm soát (test kiểm href và kiểm trang riêng; bước bấm kiểm khi chạy trình duyệt) | PASS (test tự động, 28/12/2026) | |
| H08 | V17 | Test frontend. Nguồn tiền VCB-HL đang Ngừng dùng; mở danh sách bằng đường dẫn của yêu cầu | Bộ lọc Trạng thái là Ngừng dùng, dòng VCB-HL hiện và được chọn | PASS (test tự động, 28/12/2026) | artifacts/H08-buoc-1-nguon-tien-ngung-dung.png |
| H09 | Tham số 4a | Test frontend. Chi tiết yêu cầu Đổi tham số kiểm soát, trạng thái Từ chối | Có câu 4a cùng ý kiến từ chối | PASS (test tự động, 28/12/2026) | artifacts/H07-buoc-3-tu-choi-gia-tri-cu-giu-nguyen.png |
| H10 | 2.3 dòng 9 | Test frontend. X Tắt, KTT mở Sửa tham số, gõ lý do hai dòng, nhấn Enter trong ô | Ô là textarea, Enter xuống dòng, chưa gửi lệnh; bấm Lưu thì lý do gửi đi còn dấu xuống dòng | PASS (test tự động, 28/12/2026) | |
| H11 | 2.3 dòng 9 | Test frontend. Hộp sửa lựa chọn chính sách có ô Lý do (giá trị khác nạp sẵn) | Như H10 | PASS (test tự động, 28/12/2026) | |
| H12 | V4, V5, T5 | Trình duyệt. MD ngừng hoạt động có một đề nghị P đang chờ do KTT gửi. KTT, rồi TGĐ của MD mở thẻ Lựa chọn chính sách; bấm Back sau khi xem | Không có nút Sửa, Rút ở cả hai nhóm; nhãn Đang ngừng hoạt động ở thanh trên; Back không làm nút hiện lại | PASS | artifacts/H12-buoc-1-ke-toan-truong-ngung-hoat-dong.png, artifacts/H12-buoc-2-tong-giam-doc-ngung-hoat-dong.png |
| E01 | V13 | e2e. KTT đọc lúc X Bật; TGĐ đổi X sang Tắt; KTT gửi P kèm lý do, tệp, phiên bản cũ của X | 409, câu 02 của X nêu TGĐ; giá trị P không đổi, không có đề nghị, không dòng nhật ký, không thông báo, tệp chưa bị gắn | PASS (test tự động và Chrome, 28/12/2026) | artifacts/E01-buoc-3-tu-choi-khong-tao-de-nghi.png |
| E02 | V13 | e2e. KTT đọc lúc X Tắt; TGĐ đổi X sang Bật; KTT lưu P kèm lý do và phiên bản cũ của X | 409, câu 02 của X; không có đề nghị, giá trị không đổi | PASS (test tự động và Chrome, 28/12/2026) | artifacts/E02-buoc-3-tu-choi-giu-phan-da-go.png |
| E03 | V13, đồng thời | e2e. X Bật. Gửi cùng lúc: TGĐ đổi X sang Tắt, KTT gửi đề nghị P với phiên bản X lúc đọc | Hoặc đề nghị được tạo trước rồi X đổi (đề nghị vẫn chờ, Lựa chọn TGĐ 3b), hoặc KTT bị từ chối bằng câu 02 của X; không bao giờ P đổi giá trị ngay | PASS (test tự động, 28/12/2026) | |
| E04 | V17 | Test frontend. Nguồn tiền Đang dùng, mở bằng đường dẫn của yêu cầu | Bộ lọc giữ mặc định, dòng được chọn (không đổi) | PASS (test tự động, 28/12/2026) | |
| E05 | V17 | Test frontend. Đường dẫn nêu nguồn tiền không đọc được (đã xóa sau khi rút đề nghị tạo) | Danh sách mặc định, không dòng nào được chọn, không báo lỗi | PASS (test tự động, 28/12/2026) | |
| E06 | Tham số 4a | Test frontend. Yêu cầu Đổi tham số ở Chờ xác nhận, Đã xác nhận, Đã rút | Không có câu 4a | PASS (test tự động, 28/12/2026) | |
| E07 | Tham số 4a | Test frontend. Yêu cầu Ngừng dùng nguồn tiền bị từ chối | Không có câu 4a | PASS (test tự động, 28/12/2026) | |
| E08 | 2.3 dòng 9 | Test frontend. Hộp Sửa tham số, lý do đúng 1.000 ký tự | Lưu được | PASS (test tự động, 28/12/2026) | |
| E09 | 2.3 dòng 9 | Test frontend. Hộp lựa chọn chính sách, lý do đúng 1.000 ký tự | Lưu được | PASS (test tự động, 28/12/2026) | |
| E10 | V13 | Test frontend. KTT mở Sửa tham số lúc X Tắt (hộp có ô Lý do); danh sách tải lại với X Bật khi hộp đang mở | Hộp giữ nguyên dạng có ô Lý do; bấm Lưu thì gửi phiên bản X lúc mở | PASS (test tự động, 28/12/2026) | |
| E11 | V13 | Test frontend. Máy chủ trả câu 02 của X ở hộp Sửa tham số và ở hộp gửi | Câu hiện trong hộp đang mở, hộp không đóng, không có toast "Đã gửi" hay "Đã đổi" | PASS (test tự động, 28/12/2026) | |
| E12 | 2.3 dòng 9, MSG-CHUNG-20 | Test frontend. Hộp Sửa tham số, dán lý do 1.001 ký tự, rồi gõ thêm | Ô giữ 1.000 ký tự đầu, dưới ô có câu "phần thừa đã bị cắt"; gõ thêm không vào | PASS (test tự động, 28/12/2026) | artifacts/E12-buoc-2-dan-ly-do-qua-dai.png |
| E13 | 2.3 dòng 9, MSG-CHUNG-20 | Test frontend. Hộp lựa chọn chính sách, như E12 | Như E12 | PASS (test tự động, 28/12/2026) | |
| E14 | V17, UC 4.16 bước 1 | Test frontend. Mở như H08, rồi người dùng đổi bộ lọc về "Tất cả, trừ Ngừng dùng" | Bộ lọc theo người dùng, không tự bật lại Ngừng dùng | PASS (test tự động, 28/12/2026) | |
| E15 | FIN-21 4.9 bước 5 | Test frontend. Yêu cầu tạo nguồn tiền đang chờ, mở bản ghi đích | Bộ lọc mặc định, dòng đang chờ xác nhận được chọn | PASS (test tự động, 28/12/2026) | |
| E16 | V17 | Test frontend. Mở như H08, mất kết nối khi đọc nguồn tiền đó | Màn báo lỗi có nút Tải lại; bấm Tải lại thì như H08 | PASS (test tự động, 28/12/2026) | |
| E17 | V17, L-004 | Test frontend. Đã xem danh sách lúc VCB-HL Đang dùng, nguồn tiền bị ngừng dùng, mở lại bằng đường dẫn của yêu cầu | Không tin danh sách cũ trong bộ nhớ đệm: như H08 | PASS (test tự động, 28/12/2026) | |
| E18 | V17, L-004 | Test frontend. Như E14, rồi sang trang khác và Back, hoặc F5 | Bộ lọc vẫn "Tất cả, trừ Ngừng dùng" như người dùng để | PASS (test tự động, 28/12/2026) | artifacts/E18-buoc-4-sau-back-va-f5.png |
| E19 | V17, QT-93 a | Test frontend. Dòng được chọn sau một lệnh ghi (`source` trên URL), nguồn đó sau thành Ngừng dùng; sang trang khác rồi Back | Bộ lọc không tự đổi, các dòng khác vẫn hiện | PASS (test tự động, 28/12/2026) | |
| E20 | V17 | Test frontend. Đường dẫn của yêu cầu kèm bộ lọc Loại nguồn, hoặc Thiếu tệp | Giữ nguyên bộ lọc, không ra danh sách rỗng | PASS (test tự động, 28/12/2026) | |
| E21 | V17 | Test frontend. Mở bằng đường dẫn của yêu cầu, xem URL sau khi danh sách hiện | URL còn `source`, hết dấu `linked` | PASS (test tự động, 28/12/2026) | |
| E22 | V17 | Test frontend. Đường dẫn nêu mã không đúng dạng, máy chủ trả 400 | Như E05 | PASS (test tự động, 28/12/2026) | |
| E23 | V13, MSG-CHUNG-03 | Unit. Chính người lưu tham số đã đổi X sau lúc đọc | Từ chối bằng câu 03 của X | PASS (test tự động, 28/12/2026) | |
| E24 | V13, Tham số 3b | Unit. Tham số đang có đề nghị chờ và X đã đổi | Báo đề nghị đang chờ trước, không báo X đổi | PASS (test tự động, 28/12/2026) | |
| E25 | 2.3 dòng 9 | e2e. X Tắt, gửi thẳng lệnh đổi P với lý do 1.000 ký tự | 200, giá trị đổi | PASS (test tự động, 28/12/2026) | |
| E26 | 2.3 dòng 9 | e2e. Gửi thẳng lệnh sửa lựa chọn chính sách với lý do 1.000 ký tự | 200 | PASS (test tự động, 28/12/2026) | |
| R01 | QT-83 c, V3 | Test frontend. KTT bấm Rút đề nghị, máy chủ trả `APPROVAL_WITHDRAW_DECIDED` | Hiện câu QT-83 c; dòng P được đọc lại (hết nút Rút) | PASS (test tự động, 28/12/2026) | artifacts/R01-buoc-2-rut-khi-da-quyet.png |
| R02 | QT-83 c | e2e. KTT gửi đề nghị P, TGĐ xác nhận, KTT gọi rút; lần khác TGĐ từ chối rồi KTT gọi rút | 409 `APPROVAL_WITHDRAW_DECIDED` cả hai lần; trạng thái đề nghị không đổi | PASS (test tự động, 28/12/2026) | |
| R03 | V3 | Test frontend. Rút đề nghị, máy chủ trả `APPROVAL_ALREADY_HANDLED` (đã rút ở thẻ khác); lần khác mất kết nối | Hiện câu của từng lỗi, không im lặng; dòng P được đọc lại | PASS (test tự động, 28/12/2026) | |
| R04 | QT-16.2 a, V5 | Test frontend. MD ngừng hoạt động, KTT xem P không có đề nghị | Không có nút Sửa | PASS (test tự động, 28/12/2026) | |
| R05 | QT-16.2 a, T5 | Test frontend. MD ngừng hoạt động, KTT xem P đang chờ | Không có nút Sửa tắt, không có nút Rút | PASS (test tự động, 28/12/2026) | |
| R06 | 4a | Test frontend. XEM ở MD ngừng hoạt động, P đang chờ | Không có nút nào | PASS (test tự động, 28/12/2026) | |
| R07 | 4a | Test frontend. Người có ô Sửa nhưng không có ô Đổi chính sách, P không chờ | Không có nút Sửa (không đổi) | PASS (test tự động, 28/12/2026) | |
| R08 | QT-16.2 a, V5 | Test frontend. MD ngừng hoạt động, TGĐ của MD xem nhóm lựa chọn của TGĐ | Không có nút Sửa; không có câu 2a | PASS (test tự động, 28/12/2026) | |
| R09 | QT-16.2 a | Test frontend. MD ngừng hoạt động, KTT xem nhóm lựa chọn của TGĐ | Không có nút Sửa; câu 2a vẫn hiện | PASS (test tự động, 28/12/2026) | |
| R10 | Lựa chọn TGĐ 2a | Test frontend. HL hoạt động, người chỉ Xem | Nút Sửa tắt kèm câu 2a (không đổi) | PASS (test tự động, 28/12/2026) | |
| R11 | QT-83 c2, V4 | Test frontend. MD ngừng hoạt động, người gửi xem P đang chờ | Không có nút Rút đề nghị | PASS (test tự động, 28/12/2026) | |
| R12 | QT-83 c2 | Test frontend. MD ngừng hoạt động, người gửi xem nguồn tiền có đề nghị chờ | Không có mục Rút đề nghị ở dòng nguồn tiền | BỎ (ngoài phạm vi, 28/12/2026) | |
| R13 | Tham số 4c | Test frontend. HL hoạt động, người không gửi xem P đang chờ | Không có nút Rút (không đổi) | PASS (test tự động, 28/12/2026) | |
| R14 | QT-16.2 a | e2e. MD ngừng hoạt động, KTT gọi thẳng lệnh đổi P | 403 `COMPANY_INACTIVE`; không lưu, không dòng nhật ký | PASS (test tự động, 28/12/2026) | |
| R15 | QT-16.2 a | e2e. MD ngừng hoạt động, TGĐ gọi thẳng lệnh đổi X | 403 `COMPANY_INACTIVE`; X không đổi | PASS (test tự động, 28/12/2026) | |
| R16 | QT-83 c2 | e2e. Đề nghị P của MD đang chờ, MD ngừng hoạt động, người gửi gọi rút | Bị từ chối, đề nghị vẫn Chờ xác nhận | PASS (test tự động, 28/12/2026) | |
| R17 | 2.3 dòng 9, V27 | Test frontend. Hộp Sửa tham số, lý do 1.001 ký tự lọt qua giới hạn của ô (đặt thẳng giá trị), bấm Lưu | Không gửi lệnh; dưới ô là câu của 2.3 dòng 9, không phải câu chung của biểu mẫu | PASS (test tự động, 28/12/2026) | |
| R18 | 2.3 dòng 9 | Test frontend. Hộp lựa chọn chính sách, lý do 1.001 ký tự lọt qua giới hạn của ô | Như R17 | PASS (test tự động, 28/12/2026) | |
| R19 | MSG-CHUNG-08, V5 | Test frontend. Máy chủ trả `COMPANY_INACTIVE` cho: Lưu tham số, Gửi ở hộp gửi, Lưu lựa chọn TGĐ, Lưu quy chế, Lưu lựa chọn chính sách, Áp dụng cho năm, Xóa quy chế | Mỗi nơi hiện câu 08 có tên pháp nhân, không còn câu cũ của common | PASS (test tự động, 28/12/2026) | |
| R20 | V13 | e2e. Lệnh đổi tham số thiếu phiên bản của X | 400, không lưu | PASS (test tự động, 28/12/2026) | |
| R21 | 2.3 dòng 9, MSG-CHUNG-21 | e2e. X Tắt, gửi thẳng lệnh đổi P với lý do 1.001 ký tự | 400 `CONTROL_REASON_TOO_LONG`; giá trị, nhật ký, đề nghị không đổi | PASS (test tự động, 28/12/2026) | |
| R22 | FIN-21 4.9 bước 2 | e2e. X Bật, gửi thẳng lý do 501 và 1.001 ký tự | 400 `APPROVAL_REASON_TOO_LONG` (giới hạn 500 giữ nguyên); không đổi gì | PASS (test tự động, 28/12/2026) | |
| R23 | 2.3 dòng 9, MSG-CHUNG-21 | e2e. Gửi thẳng lý do 1.001 ký tự ở lệnh sửa lựa chọn chính sách và ở Áp dụng cho năm | 400, `POLICY_REASON_TOO_LONG` ở ô `reason`; lựa chọn, nhật ký không đổi | PASS (test tự động, 28/12/2026) | |
| R24 | 2.3 dòng 9, MSG-CHUNG-21 | Test frontend. Máy chủ trả `CONTROL_REASON_TOO_LONG` cho hộp Sửa tham số | Dưới ô Lý do là "Lý do tối đa 1.000 ký tự. Hãy rút gọn", chỉ một câu báo | PASS (test tự động, 28/12/2026) | |
| R25 | 2.3 dòng 9, MSG-CHUNG-21 | Test frontend. Máy chủ trả `POLICY_REASON_TOO_LONG` ở ô `reason` cho hộp lựa chọn chính sách | Như R24 | PASS (test tự động, 28/12/2026) | |

## Ghi chú lần chạy trình duyệt 2026-12-28 (PR A)

- Chrome với máy chủ và Postgres thật: H07 (bấm Mở bản ghi đích ở yêu cầu, tới đúng thẻ Lựa chọn chính sách), H08 và E18 (mở nguồn tiền Ngừng dùng bằng đường dẫn, đổi bộ lọc, sang trang khác, Back, F5; nguồn tiền dựng thẳng trong database), H09, E12 (dán 1.200 ký tự, ô giữ 1.000), H12, R01 (Tổng giám đốc từ chối rồi Kế toán trưởng bấm Rút trên bản cũ).
- H12: đổi trạng thái pháp nhân thẳng trong database, tải lại trang rồi mới kiểm.
- Các case còn lại chỉ có test tự động.

## Ghi chú lần chạy trình duyệt 2026-12-28 (PR B)

Hai phiên Chrome ở Hoàn Long, máy chủ và Postgres thật: Kế toán trưởng mở hộp Sửa tham số Hạn điền ngày phát hành báo cáo tài chính năm, Tổng giám đốc đổi lựa chọn.

- E02: hộp mở lúc Tắt, Tổng giám đốc đổi sang Bật, danh sách tải lại sau hộp. Lưu bị từ chối, câu báo nêu lựa chọn, người đổi, giờ; giá trị và lý do đã gõ còn nguyên.
- E01: hộp gửi mở lúc Bật, Tổng giám đốc đổi sang Tắt. Gửi bị từ chối bằng cùng câu; tham số vẫn 90 ngày, không có đề nghị mới (đọc database). Lần chạy này không kèm tệp; phần tệp chỉ kiểm bằng e2e.
