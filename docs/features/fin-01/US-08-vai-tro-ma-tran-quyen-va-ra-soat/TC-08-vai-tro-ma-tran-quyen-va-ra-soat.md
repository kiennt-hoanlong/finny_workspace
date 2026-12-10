Last run: PENDING
Last synced: 2026-12-10

<!-- Mode: Mixed -->
<!-- Nguồn: uc-4-09, uc-4-10, uc-4-11, uc-4-12; sequences.md#7-gán-và-gỡ-vai-trò, #8-lưu-ma-trận-quyền, #18-vai-trò-xem-báo-cáo, #19-rà-soát-quyền-phiên-và-lượt-đăng-nhập -->

Dữ liệu: lệnh cài đặt ban đầu (QT-47), Hoàn Long (HL) và Mindra (MDR) đều có đánh dấu Được kiêm nhiệm trừ khi case ghi khác. "QTV" là quản trị viên nạp sẵn (Quản trị tại HL và MDR). Case ghi "gọi API" kiểm ở máy chủ, không qua màn hình. Case đồng thời (E01 đến E06) viết thành test e2e, chủ dự án chạy.

| ID | Nhánh | Điều kiện và thao tác | Kết quả mong đợi | Kết quả |
| --- | --- | --- | --- | --- |
| H01 | Chính 1 | QTV mở trang chi tiết Trưởng bộ phận QC | Mỗi pháp nhân QTV có quyền Xem FIN-01 một khối: vai trò, người gán, ngày gán; khối của pháp nhân không có quyền Xem không hiện | PENDING |
| H02 | Chính 2, 3a | QTV bấm Gán vai trò ở MDR | Hộp chọn chín vai trò, vai trò đã gán hiện mờ "Đã gán", Tổng giám đốc hiện mờ, có chữ gợi ý "Vai trò không tự hết hạn..." | PENDING |
| H03 | Chính 4 | QTV gán Quản lý (không thuộc Gửi ngay) cho Trưởng bộ phận QC tại MDR | Không hỏi mật khẩu; lưu ngay; câu báo bước 4; dòng mới trong khối MDR; mọi phiên của người được gán kết thúc; một dòng nhật ký; Tổng giám đốc không nhận tin | PENDING |
| H04 | Chính 4, QT-03b, QT-46.1 | QTV gán cùng lúc Xem báo cáo và Nhân sự cho Trưởng bộ phận QC tại MDR | Hỏi lại mật khẩu; lưu cả hai trong một lần; một dòng nhật ký, một tin liệt kê hai vai trò tới Tổng giám đốc MDR; không gửi tin cho người được gán | PENDING |
| H05 | 4.10 | Sau H04, xem khối MDR của Trưởng bộ phận QC | Dòng Xem báo cáo có ghi chú "Xem báo cáo: toàn bộ pháp nhân" | PENDING |
| H06 | Chính, QT-07 | Người được gán ở H03 thao tác tiếp ở trình duyệt đang mở | Về màn hình đăng nhập với câu báo 6a; đăng nhập lại thì có quyền của vai trò mới | PENDING |
| H07 | Gỡ 1 đến 3 | QTV bấm Gỡ vai trò Quản lý của Trưởng bộ phận QC (không là trưởng phòng) tại MDR, xác nhận | Hộp xác nhận của luồng gỡ; gỡ xong dòng biến mất; mọi phiên của người đó kết thúc; một dòng nhật ký; không hỏi mật khẩu | PENDING |
| H08 | Gỡ 1, QT-03b | QTV gỡ vai trò Xem báo cáo của Trưởng bộ phận QC tại MDR | Hỏi lại mật khẩu trong hộp gỡ; gỡ xong Tổng giám đốc MDR nhận tin ngay | PENDING |
| H09 | G1a | QTV tự gỡ vai trò Quản lý của mình tại MDR | Trang của chính mình có nút Gỡ; gỡ được; nhật ký ghi lần tự gỡ; phiên của QTV kết thúc | PENDING |
| H10 | 4.11 bước 1, 2 | Người có quyền Xem FIN-01 mở Vai trò và quyền | Chín vai trò kèm mô tả và số người đang giữ tại pháp nhân đang làm việc (không đếm tài khoản Đã khóa); chọn một vai trò thì hiện ma trận, hàng theo phân hệ, ô không có trên hàng hiện xám (Bảng 4.11d) | PENDING |
| H11 | 4.11 bước 3, 4b đến 4g | Rê chuột lên ô thường và ô khóa cứng | Ô thường hiện nghĩa của ô ở hàng đó; ô khóa cứng có ổ khóa, không bấm được, hiện câu 4b, 4c, 4d, 4e, 4g tương ứng | PENDING |
| H12 | 4.11 bước 1 | Bấm số người đang giữ của vai trò Kế toán trưởng | Mở Rà soát quyền đã lọc sẵn vai trò Kế toán trưởng và pháp nhân đang làm việc | PENDING |
| H13 | 4.11 bước 4 đến 6 | QTV tại HL chọn Kế toán, bật Tạo, Sửa ở hàng FIN-04, tắt Xem ở hàng FIN-21, Lưu | Ô đổi được tô nền, đếm "3 ô chưa lưu"; tóm tắt bật 2, tắt 1, 1 người bị ảnh hưởng; nhập lại mật khẩu; câu báo bật 2, tắt 1; nhật ký có từng ô; không ai nhận tin ngay | PENDING |
| H14 | QT-30 | QTV bật Sửa ở hàng FIN-04 của Quản lý khi ô Xem đang tắt | Ô Xem cùng hàng tự bật | PENDING |
| H15 | QT-40 d | QTV bật một ô ở hàng FIN-02 của vai trò Xem báo cáo, lưu | Tổng giám đốc của mọi pháp nhân nhận thông báo kiểm soát liệt kê ô vừa bật | PENDING |
| H16 | QT-33 | Sau H13, người giữ Kế toán thao tác tiếp mà không đăng nhập lại | Được phép hoặc bị từ chối theo ma trận mới ngay ở thao tác đó | PENDING |
| H17 | Sửa vai trò | QTV tại HL đổi tên Thủ quỹ thành "Thủ quỹ tiền mặt", mô tả mới (gọi API) | Lưu; tên mới hiện ở mọi nơi; một dòng nhật ký; Tổng giám đốc mọi pháp nhân nhận tin kèm tên gốc | PENDING |
| H18 | 4.12 bước 1 | Người có quyền Xem FIN-01 mở Rà soát quyền | Mỗi dòng một lần gán: người dùng, trạng thái tài khoản, pháp nhân, vai trò, người gán, ngày gán; chỉ pháp nhân người xem có quyền Xem; 50 dòng một trang | PENDING |
| H19 | 4.12 bước 2 | Lọc HL, rồi vai trò Kế toán trưởng, rồi trạng thái Đã khóa | Mỗi lần lọc chỉ còn dòng khớp; dữ liệu nạp sẵn: lọc Kế toán trưởng còn 2 dòng (HL, MDR), thêm Đã khóa thì không còn dòng | PENDING |
| H20 | 4.12 bước 3 | Khóa một tài khoản còn vai trò; bật "Chỉ hiện dòng cần chú ý" | Dòng của tài khoản đó có ghi chú "Tài khoản Đã khóa còn giữ vai trò"; các dòng không cần chú ý bị ẩn; tiêu đề đếm số dòng | PENDING |
| H21 | 4.12 bước 3 | Người giữ Kế toán trưởng và Thủ quỹ tại HL | Mọi dòng gán của người đó có ghi chú "Được kiêm nhiệm" | PENDING |
| H22 | 4.12 bước 3 | Pháp nhân có đánh dấu Được kiêm nhiệm, chưa có tệp căn cứ | Một dòng riêng cho pháp nhân đó, ghi chú "Được kiêm nhiệm chưa rà lại", cột Vai trò và Người gán trống | PENDING |
| H23 | 4.12 bước 3, QT-02 | Tài khoản có vai trò, không nối hồ sơ nhân viên nào | Mọi dòng gán của tài khoản có ghi chú "Tài khoản không gắn hồ sơ nhân viên" | PENDING |
| H24 | 4.12 bước 4 | Bấm một dòng ở Rà soát quyền | Mở trang chi tiết người dùng của dòng đó | PENDING |
| H25 | 4.12 bước 5 | Bấm In khi đang lọc MDR | Bản in đúng bộ lọc, đầu trang ghi ngày giờ in và người in; một dòng nhật ký lần in | PENDING |
| H26 | 4.12 phiên 1 | Mở tab Phiên đăng nhập | Cột theo Bảng 3.8, mặc định lọc Đang mở, mới nhất ở trên; phiên chưa có pháp nhân hiện "Chưa chọn"; chỉ phiên của người có vai trò ở pháp nhân người xem có quyền Xem | PENDING |
| H27 | 4.12 phiên 2 | QTV (Quản trị tại HL) mở tab Lượt đăng nhập, lọc theo một email không có tài khoản đã thử 3 lần | Thấy đủ 3 lượt thất bại kèm thời điểm, lý do, IP; mới nhất ở trên; không có nút sửa, xóa; lọc theo khoảng ngày, email, kết quả | PENDING |
| H28 | Kết thúc phiên | QTV bấm Kết thúc ở một phiên Đang mở của Trưởng bộ phận QC, xác nhận | Phiên chuyển Đã kết thúc; câu báo Bảng 3.6; một dòng nhật ký; thao tác kế tiếp của phiên đó về đăng nhập với câu 6a | PENDING |
| H29 | K1d | QTV bấm "Kết thúc tất cả phiên" ở trang chi tiết Trưởng bộ phận QC (2 phiên mở) | Hỏi theo K1d nêu đúng số phiên; đồng ý thì cả hai phiên kết thúc; câu báo Bảng 3.6 | PENDING |
| H30 | Kết thúc phiên, Bảng 3.3a | QTV kết thúc một phiên của Tổng giám đốc MDR | Tổng giám đốc khác trong nhóm nhận ngay thông báo kiểm soát; Tổng giám đốc bị kết thúc phiên không nhận tin này | PENDING |
| E01 | QT-11a, kiểm thêm 1 của 4.9 | MDR có hai quản trị viên A, B. Cùng lúc QTV khóa B, còn B gỡ vai trò Quản trị của A (gọi API, e2e) | Chỉ việc ghi trước thành công; việc sau bị chặn theo QT-11, không đổi gì | PENDING |
| E02 | 3a, QT-25 | Hai QTV cùng gán Kế toán cho một người tại MDR cùng lúc (e2e) | Một lần lưu thành công; lần sau nhận câu báo 3a, không có dòng gán trùng | PENDING |
| E03 | QT-11a, QT-27 | Cùng lúc gán Thủ quỹ và Kế toán cho một người tại pháp nhân X không đánh dấu, mỗi yêu cầu một vai trò (e2e) | Chỉ một vai trò được gán; yêu cầu sau bị chặn với câu 3c | PENDING |
| E04 | QT-11a d | Cùng lúc khóa tài khoản và gán vai trò cho tài khoản đó (e2e) | Nếu khóa ghi trước thì lần gán bị từ chối vì tài khoản không còn đang hoạt động; không có dòng gán cho tài khoản Đã khóa | PENDING |
| E05 | 4.11, lưu đồng thời | Hai QTV tại HL cùng mở ma trận của Kế toán, cả hai sửa rồi lưu (e2e) | Lần lưu sau bị từ chối với câu dữ liệu đã đổi; ô của lần lưu trước giữ nguyên | PENDING |
| E06 | G1b, QT-11a | MDR có một quản trị viên đang hoạt động; cùng lúc gửi hai yêu cầu gỡ Quản trị của hai người giữ vai trò Quản trị (một Đang hoạt động, một Đã khóa) (e2e) | Gỡ của tài khoản Đã khóa được; gỡ làm mất quản trị viên đang hoạt động cuối cùng bị chặn với câu G1b | PENDING |
| E07 | QT-27a b, kiểm thêm 2 của 4.9 | Kế toán trưởng giữ Kế toán tại X; X và Y không đánh dấu; gán Thủ quỹ tại Y | Gán được | PENDING |
| E08 | QT-27a | Gán Kế toán cho người đang giữ Kế toán trưởng tại cùng pháp nhân | Gán được, không hỏi Được kiêm nhiệm | PENDING |
| E09 | 3d | Pháp nhân có đánh dấu; gán Thủ quỹ cho người giữ Kế toán trưởng | Hỏi lại theo câu 3d nêu vai trò đang giữ; Hủy thì không đổi gì; Vẫn gán thì lưu và Tổng giám đốc nhận tin | PENDING |
| E10 | 3g | Pháp nhân có đánh dấu; gán Quản lý cho người đang giữ Quản trị | Hỏi lại theo câu 3g; Vẫn gán thì lưu | PENDING |
| E11 | 3f | Mở trang của người dùng Đã khóa | Không có nút Gán vai trò, vẫn có nút Gỡ; gỡ được | PENDING |
| E12 | 3f, QT-16 | Pháp nhân X ngừng hoạt động; mở khối X trên trang người dùng | Không có nút Gán vai trò và Gỡ; gọi API gán hoặc gỡ ở X bị từ chối | PENDING |
| E13 | G3a | Gỡ vai trò cuối cùng của Trưởng bộ phận QC tại MDR, nơi người đó đang làm việc | Gỡ được; đăng nhập lại thì hệ thống chọn pháp nhân theo QT-08, không còn pháp nhân nào thì mở Hồ sơ của tôi | PENDING |
| E14 | G2d | Gỡ Quản lý của người đang là trưởng phòng Bộ phận QC tại MDR | Hỏi theo câu G2d; Vẫn gỡ thì gỡ; Hủy thì không đổi gì | PENDING |
| E15 | 3a | Lưu hộp Gán vai trò mà không chọn vai trò nào | Nút Lưu không gửi được hoặc hiện lỗi; không có dòng gán mới | PENDING |
| E16 | 4.11 kiểm thêm 3 | QTV tại HL bật Mở lại ở hàng FIN-13 cho Kế toán, lưu | Lưu được (không phải khóa cứng) | PENDING |
| E17 | 4.11 kiểm thêm 4 | Đổi một ô của Kế toán với dữ liệu nạp sẵn | Tóm tắt ghi 1 người bị ảnh hưởng dù người đó giữ Kế toán ở hai pháp nhân | PENDING |
| E18 | 4.11 kiểm thêm 6, QT-40 e | QTV đang giữ Quản lý tại MDR; bật một ô ở hàng FIN-01-HR cho Quản lý, hoặc tắt Xem ở hàng FIN-02 của Quản lý | Lưu được | PENDING |
| E19 | 5a | Đổi ô rồi bấm sang tab Rà soát quyền mà chưa lưu | Hỏi câu 5a; ở lại thì giữ ô đã đổi; vẫn rời thì bỏ thay đổi | PENDING |
| E20 | 1a, QT-32 | Trưởng bộ phận kinh doanh giữ Quản trị chỉ tại MDR, mở Vai trò và quyền | Chỉ xem: không có nút Lưu, Sửa, ô không bấm được; gọi API lưu bị từ chối và ghi Bị từ chối | PENDING |
| E21 | S1b | Đổi tên vai trò trùng tên vai trò khác khác hoa thường, hoặc trùng tên mục menu "Nhân viên" (gọi API) | Từ chối với câu S1b tương ứng, không lưu | PENDING |
| E22 | 3a | Rà soát quyền khi không có dòng cần chú ý và đang bật "Chỉ hiện dòng cần chú ý" | Hiện câu 3a của 4.12 | PENDING |
| E23 | 4.12 kiểm thêm 3 | Giám đốc Mindra chỉ có quyền Xem FIN-01 tại MDR mở Rà soát quyền và Phiên đăng nhập | Chỉ thấy lần gán tại MDR và phiên của người có vai trò ở MDR; không có nút Kết thúc (K1b) | PENDING |
| E24 | QT-06, kiểm thêm 4 của 4.12 | Giám đốc Mindra mở Lượt đăng nhập, lọc email không có tài khoản ở H27 | Không thấy lượt nào | PENDING |
| E25 | K1a | Xem phiên Hết hạn và Đã kết thúc | Không có nút Kết thúc | PENDING |
| E26 | K1c | QTV bấm Kết thúc ở chính phiên đang dùng | Hỏi câu K1c; đồng ý thì xử lý như đăng xuất | PENDING |
| E27 | QT-16.2 | Pháp nhân đang làm việc ngừng hoạt động, mở Phiên đăng nhập | Xem được, không có nút Kết thúc; gọi API kết thúc bị từ chối | PENDING |
| E28 | QT-06 | Lượt đăng nhập với chuỗi không phải email | Cột email hiện "không hợp lệ" | PENDING |
| R01 | 3b, QT-27 c | Pháp nhân có đánh dấu; gán Kế toán cho người giữ Tổng giám đốc tại MDR (gọi API) | Vai trò hiện mờ trên màn hình; API từ chối với câu 3b căn cứ "kiểm soát nội bộ của Finny" | PENDING |
| R02 | 3c | Pháp nhân X không đánh dấu; gán Thủ quỹ cho người giữ Kế toán tại X | Từ chối với câu 3c, không lưu vai trò nào | PENDING |
| R03 | 3b, QT-45.1, kiểm thêm 3 của 4.9 | Gán Quản trị tại HL cho Kế toán trưởng (chỉ giữ Kế toán trưởng tại MDR) | Từ chối với câu 3b của QT-45.1, không lưu | PENDING |
| R04 | 3g | Pháp nhân X không đánh dấu; gán Người lập phiếu cho người giữ Quản trị tại X | Từ chối với câu 3g nhánh không đánh dấu | PENDING |
| R05 | 3e, QT-45.3 | QTV mở trang của chính mình; gọi API tự gán | Không có nút Gán vai trò, chỗ nút hiện chữ xám 3e; API từ chối với câu 3e | PENDING |
| R06 | 3h | Gọi API gán Tổng giám đốc | Từ chối với câu 3h | PENDING |
| R07 | 3i, QT-43.7 | Người có hồ sơ nhân viên ở MDR đã có ngày nghỉ việc; gán vai trò tại MDR | Khung báo lỗi trong hộp gán với câu 3i, "Chưa lưu vai trò nào" | PENDING |
| R08 | Chính 3, QT-46.1 d | Gán cùng lúc Quản lý (đạt) và Thủ quỹ (vi phạm 3c) | Không vai trò nào được gán | PENDING |
| R09 | G1b | Gỡ Quản trị của quản trị viên đang hoạt động cuối cùng của MDR | Từ chối với câu G1b | PENDING |
| R10 | G2a, QT-38 | Gỡ Kế toán trưởng của người đang đứng tên kế toán trưởng MDR | Từ chối với câu G2a | PENDING |
| R11 | G2c | Gỡ Tổng giám đốc của người giữ vai trò Tổng giám đốc đang hoạt động cuối cùng tại MDR | Từ chối với câu G2c | PENDING |
| R12 | QT-03b | Gán Kế toán (Gửi ngay) với mật khẩu nhập lại sai | Từ chối, không gán; lần sai được đếm như đăng nhập sai | PENDING |
| R13 | QT-33 | Người chỉ có quyền Xem FIN-01 gọi API gán, gỡ vai trò | Từ chối 403, nhật ký có dòng Bị từ chối | PENDING |
| R14 | 4a, QT-30 | Tắt ô Xem ở hàng còn hành động khác đang bật | Câu 4a, ô Xem giữ nguyên | PENDING |
| R15 | 4f, QT-40 e | QTV giữ Quản lý tại MDR, bật ô ở hàng FIN-02 hoặc ô Tạo ở hàng FIN-03 cho Quản lý | Câu 4f, ô giữ nguyên; gọi API cũng bị từ chối | PENDING |
| R16 | QT-31, kiểm thêm 2 của 4.11 | Gọi API bật Ghi sổ ở hàng FIN-13 cho Tổng giám đốc, hoặc tắt Xem FIN-01 của Quản trị | Từ chối, không lưu; nhật ký có dòng Bị từ chối | PENDING |
| R17 | QT-03b | Lưu ma trận với mật khẩu nhập lại sai | Từ chối, ma trận giữ nguyên | PENDING |
| R18 | S1a | Đổi tên vai trò thành chuỗi trống hoặc chỉ khoảng trắng (gọi API) | Từ chối với câu S1a | PENDING |
| R19 | QT-24 | Gọi API thêm hoặc xóa vai trò | Không có route; màn hình không có nút thêm, xóa, tắt vai trò | PENDING |
| R20 | K1b, QT-33 | Người chỉ có quyền Xem FIN-01 gọi API kết thúc phiên của người khác | Từ chối 403, phiên vẫn mở | PENDING |
