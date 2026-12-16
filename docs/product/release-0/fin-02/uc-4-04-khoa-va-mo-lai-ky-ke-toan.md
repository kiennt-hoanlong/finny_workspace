# FIN-02 UC 4.4 Khóa và mở lại kỳ kế toán

> Chép từ đặc tả FIN-02 v1.68 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-14. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.4 Khóa và mở lại kỳ kế toán

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khóa và mở lại kỳ kế toán |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần khóa kỳ theo thứ tự khi kỳ đủ điều kiện, để số đã khóa không bị thay đổi. Kế toán trưởng, Tổng giám đốc Hoàn Long, Giám đốc Mindra cần mở lại kỳ đã khóa sau cùng kèm lý do. Mục đích: sửa được sổ khi chứng từ về muộn mà vẫn lưu vết, và Tổng giám đốc biết ngay khi sổ bị đổi. |
| Tác nhân | Người có **quyền Khóa kỳ**: **khóa kỳ**. Người có **quyền Mở lại kỳ** trên FIN-02 FIN_Danh muc ke toan tại công ty: **mở lại kỳ** (QT-67). Người có **quyền** Xem: xem lịch sử, kiểm tra sổ. Tổng giám đốc: nhận **thông báo kiểm soát**, xác nhận mở lại kỳ của năm đã phát hành **báo cáo tài chính**. |
| Mô tả ngắn | Người dùng khóa một kỳ để khóa **sổ kế toán** của kỳ đó. Khi cần điều chỉnh số liệu trên sổ kế toán, người dùng **mở lại kỳ** đã khóa sau cùng. Mỗi lần khóa hay mở lại, hệ thống đều lưu lịch sử và báo cho Tổng giám đốc. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Công ty đã có **năm tài chính** và kỳ (4.3). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, đang ở danh sách kỳ của một **năm tài chính**. Người có quyền Xem mở được danh sách kỳ, bấm "Lịch sử" và "Kiểm tra sổ". Nút "Khóa kỳ" chỉ hiện với người có quyền Khóa kỳ. Nút "Mở lại kỳ" chỉ hiện với người có quyền Mở lại kỳ. Nút "Rút đề nghị" chỉ hiện với người đề nghị. |
| Quy tắc áp dụng | QT-14.1, QT-17 đến QT-23, QT-62, QT-63, QT-66, QT-67, QT-74, QT-83 đến QT-87, QT-92 |
| Kết quả | Kỳ đổi trạng thái. Có thêm một dòng **lịch sử khóa kỳ**. |
| Kết quả khi thất bại | Kỳ giữ nguyên trạng thái, không có dòng lịch sử mới. Hệ thống hiện các điều kiện chưa đạt. Đề nghị mở lại bị từ chối hoặc không còn hiệu lực thì kỳ vẫn Đã khóa. |

**Luồng chính (khóa kỳ)**

1. Hệ thống hiện danh sách kỳ của năm: số thứ tự, ngày bắt đầu, ngày kết thúc, trạng thái, người khóa, thời điểm khóa. Kỳ có đề nghị mở lại đang chờ thì có nhãn "Đang chờ Tổng giám đốc xác nhận mở lại". Kỳ sắp theo số thứ tự tăng dần, kỳ 1 ở trên. Người dùng lọc theo trạng thái: Đang mở, Đã khóa, hoặc Tất cả; mặc định Đang mở, để kỳ cần khóa nằm ở đầu danh sách. Ở Release 0, lối vào duy nhất để khóa kỳ là menu "Danh mục › Năm và kỳ", bấm vào dòng của một năm để mở danh sách kỳ của năm đó.
2. Người dùng có quyền Khóa kỳ bấm "Khóa kỳ" ở một kỳ Đang mở.
3. Hệ thống chạy ngay một lượt **đối soát số dư** cho công ty (FIN-13 QT-55). Sau đó hệ thống kiểm tra sáu điều kiện khóa kỳ dưới đây. Hệ thống kiểm tất cả rồi hiện kết quả một lần (xem ngoại lệ 3i): vướng nhiều điều kiện thì báo hết, không dừng ở điều kiện đầu tiên. Kỳ phải thỏa cả sáu điều kiện (QT-66); thứ tự dưới đây là thứ tự hiện trên màn hình:
   - (a) mọi kỳ trước đã khóa (QT-18);
   - (b) không còn **bút toán nháp** có ngày **hạch toán** trong kỳ;
   - (c) đã bỏ theo quyết định họp 10/12/2026 (không còn bút toán chờ ghi lại);
   - (d) lượt **đối soát số dư** vừa chạy ở bước này đã xong và không có dòng lệch chưa xử lý;
   - (e) đã bỏ theo quyết định họp 10/12/2026 (số dư đầu kỳ bằng 0, không còn đợt số dư đầu kỳ cần xác nhận);
   - (f) công ty đã khai báo **Kế toán trưởng**;
   - (g) **báo cáo ngoại lệ hằng tháng** của chính kỳ đang khóa đã được Tổng giám đốc xác nhận đã xem; kỳ của tháng nhập bù không có báo cáo nên không cần (QT-66 g). Xác nhận đã xem của kỳ vẫn giữ khi kỳ được mở lại rồi khóa lại. Việc mở lại và các bút toán thêm vào nằm trong báo cáo ngoại lệ của tháng thao tác (QT-85 b);
   - (h) công ty không có sự cố sửa dữ liệu chưa giải quyết, tức Đang mở hoặc Đã kết luận (FIN-21 QT-33.1).
4. Hệ thống hỏi xác nhận "Khóa kỳ 12/2027 của Hoàn Long? Sau khi khóa không ghi sổ được vào kỳ này". Hộp thoại liệt kê sáu điều kiện đánh số 1 đến 6, mỗi dòng có dấu Đạt. Các chữ (a) đến (h) chỉ là mã tham chiếu trong đặc tả, không hiện trên màn hình. Kỳ còn **dòng tiền** mang chỉ tiêu Chưa phân loại thì hộp thoại có thêm dòng cảnh báo vàng (QT-92); xem ngoại lệ Khóa, bước 4b. Người dùng nhập lý do nếu cần, bấm "Khóa kỳ".
5. Hệ thống chuyển kỳ sang Đã khóa, ghi người khóa và thời điểm khóa. Hệ thống tính **mã kiểm tra sổ** của kỳ từ mọi bút toán đã có số của kỳ, nối với mã của kỳ liền trước (QT-22). Kỳ là kỳ cuối của một chu kỳ đánh số thì hệ thống đóng các dãy **số chứng từ** của chu kỳ đó (QT-74). Hệ thống tự đưa vào lưu trữ các tệp chỉ gắn với chứng từ của kỳ (FIN-21 QT-28). Kỳ là kỳ cuối năm thì hệ thống mang số dư sang năm sau, không lập bút toán; năm sau chưa mở thì mang lúc mở năm sau (QT-18 b). Lệnh khóa thứ hai cho kỳ đã Đã khóa thì hệ thống không làm gì, hiện "Kỳ 12/2027 đã khóa. Hãy tải lại trang để xem trạng thái mới" (QT-93 e).
6. Hệ thống ghi một dòng lịch sử với thao tác **Khóa kỳ** kèm mã kiểm tra sổ. Hệ thống ghi nhật ký với hành động Khóa kỳ. Hệ thống gửi thông báo kiểm soát kèm mã kiểm tra sổ cho Tổng giám đốc (QT-84). Màn hình hiện "Đã khóa kỳ 12/2027 của Hoàn Long". Mã mới khác mã của lần khóa trước thì thông báo kèm danh sách bút toán được thêm, sửa, hủy giữa hai lần khóa (QT-22). Mọi kỳ của năm đã khóa thì năm chuyển sang Đã khóa (QT-23). Hộp thoại đóng, danh sách kỳ hiện lại, dòng kỳ vừa khóa được chọn sẵn (QT-93 a).

**Luồng mở lại kỳ**

1. Người có quyền Mở lại kỳ trên FIN-02 tại công ty bấm "Mở lại kỳ" ở một kỳ Đã khóa (QT-67). Ví dụ ở Hoàn Long, người đó là Kế toán trưởng hoặc Tổng giám đốc Hoàn Long. Nút "Mở lại kỳ" chỉ hiện ở kỳ đã khóa sau cùng; ngoại lệ 2a chỉ xảy ra khi gọi thẳng chức năng.
2. Hệ thống kiểm tra kỳ thỏa cả hai điều kiện (QT-20.1):
   - là kỳ đã khóa sau cùng của công ty;
   - không phải kỳ trước kỳ đầu tiên dùng Finny.
3. Hệ thống mở hộp thoại "Mở lại kỳ". Mở lại kỳ là đường sửa chính khi bút toán sai nằm ở kỳ đã khóa (QT-20.1 c). Người dùng nhập lý do, nêu số bút toán cần sửa, không ghi số tiền, rồi bấm "Mở lại kỳ".
4. Hệ thống chuyển kỳ về Đang mở. Hệ thống xóa người khóa, thời điểm khóa và mã kiểm tra sổ ở kỳ; mã cũ vẫn còn trong lịch sử (QT-22). Các dãy số chứng từ đã đóng khi khóa kỳ này được mở lại (QT-74). Kỳ là kỳ cuối năm thì số dư đã mang sang năm sau được tính lại khi khóa lại kỳ này (QT-18 b).
5. Hệ thống ghi một dòng lịch sử với thao tác Mở lại kỳ kèm lý do, ghi nhật ký với hành động Mở lại. Hệ thống gửi ngay thông báo kiểm soát cho Tổng giám đốc kèm kỳ và người mở, và cho người nhận thêm ở QT-84 f. Lý do chỉ xem trong Finny (QT-84 d). Năm đang Đã khóa thì trở về Đang mở. Màn hình hiện "Đã mở lại kỳ 12/2027 của Hoàn Long"; hộp thoại đóng, dòng kỳ vừa mở được chọn sẵn (QT-93 a).
6. Kế toán trưởng đứng tên nhận tin Lark khi người mở là người khác: "Kỳ 12/2027 của Hoàn Long vừa được Tổng giám đốc Hoàn Long mở lại. Mở Finny để xem lý do. Hãy sửa và khóa lại trước 20/01/2028". Tin không nêu số tiền (FIN-04 QT-22).

**Luồng xem lịch sử và kiểm tra sổ**

1. Người có **quyền** Xem bấm "Lịch sử" ở một kỳ. Hệ thống hiện các lần khóa, mở lại, mới nhất ở trên. Mỗi lần có thao tác, người làm, thời điểm, lý do, mã kiểm tra sổ.
2. Lần khóa có mã kiểm tra sổ khác lần khóa liền trước được gắn nhãn "Sổ đã thay đổi so với lần khóa trước". Nhãn chỉ so các dòng Khóa kỳ; dòng "Lấy mốc mới sau sự cố" không gắn nhãn này.
3. Ở một kỳ Đã khóa, người dùng bấm "Kiểm tra sổ". Hệ thống tính lại mã kiểm tra sổ từ các bút toán đang có của kỳ, rồi so với mã đã lưu (QT-22).
4. Hai mã trùng nhau: hệ thống hiện "Sổ kỳ 12/2027 khớp với lúc khóa". Kỳ đã lấy mốc mới sau sự cố (QT-22 i) thì hệ thống hiện "Sổ kỳ 03/2027 khớp với mốc ngày 20/05/2027. Sổ kỳ này đã được sửa ngoài Finny, sự cố mở ngày 12/05/2027 đã giải quyết". Kỳ sau chỉ được tính lại mã theo chuỗi mới thì hệ thống hiện "Sổ kỳ 04/2027 khớp với lúc khóa. Mã đã tính lại theo mốc mới của kỳ 03/2027".

**Luồng ngoại lệ**

Khóa kỳ:

- Khóa, bước 3a. Còn kỳ trước đang mở: hệ thống không khóa, hiện "Chưa khóa được kỳ 02/2027: kỳ 01/2027 còn đang mở. Hãy khóa các kỳ trước".
- Khóa, bước 3b. Còn bút toán nháp có **ngày hạch toán** trong kỳ: hệ thống không khóa (QT-66). Hệ thống hiện "Kỳ 12/2027 còn 3 bút toán nháp. Hãy ghi sổ hoặc xóa các bút toán nháp rồi khóa kỳ", kèm liên kết tới Sổ nhật ký chung (FIN-13 FIN_But toan va so cai), lọc sẵn bút toán nháp của kỳ.
- Khóa, bước 3c. (đã bỏ theo quyết định họp 10/12/2026: không còn điều kiện về bút toán chờ ghi lại.)
- Khóa, bước 3d. Lượt đối soát vừa chạy có dòng lệch chưa xử lý: hệ thống không khóa (QT-66). Hệ thống hiện "Đối soát số dư của Hoàn Long vừa chạy có 1 dòng lệch chưa xử lý. Hãy xử lý các dòng lệch rồi khóa kỳ", kèm liên kết tới kết quả đối soát. Lệch do hệ thống thì Kế toán trưởng chạy "Tính lại số dư từ sổ" ở FIN-13. Lượt đối soát chạy lỗi: hệ thống không khóa, hiện "Đối soát số dư chưa chạy xong nên chưa khóa được kỳ 12/2027. Hãy bấm Khóa kỳ lại sau ít phút".
- Khóa, bước 3e. (đã bỏ theo quyết định họp 10/12/2026: số dư đầu kỳ bằng 0, không còn đợt số dư đầu kỳ cần xác nhận).
- Khóa, bước 3f. Công ty chưa khai báo Kế toán trưởng: hệ thống không khóa, hiện "Mindra chưa khai báo kế toán trưởng. Hãy nhờ quản trị viên tại Hoàn Long khai báo ở thông tin pháp nhân rồi khóa kỳ" (QT-66 f; FIN-01 QT-38). Người bấm khóa kỳ không tự khai báo được.
- Khóa, bước 3g. Báo cáo ngoại lệ hằng tháng của kỳ đang khóa chưa được Tổng giám đốc xác nhận đã xem: hệ thống không khóa (QT-66, QT-85). Hệ thống hiện "Báo cáo ngoại lệ kỳ 12/2027 của Hoàn Long chưa được Tổng giám đốc xác nhận đã xem. Hãy nhờ Tổng giám đốc xác nhận rồi khóa kỳ".
- Khóa, bước 3h. Công ty có sự cố sửa dữ liệu chưa giải quyết: hệ thống không khóa (QT-66 h). Hệ thống hiện "Mindra đang có sự cố sửa dữ liệu chưa giải quyết. Hãy chờ Tổng giám đốc xác nhận kết luận rồi khóa kỳ".
- Khóa, bước 3i. Còn điều kiện chưa đạt: hệ thống không khóa. Hộp thoại hiện đủ sáu điều kiện, mỗi dòng có dấu Đạt hoặc Chưa đạt. Dòng chưa đạt kèm câu báo của bước 3a đến 3h và liên kết tới nơi xử lý. Nút "Khóa kỳ" mờ khi còn dòng chưa đạt.
- Khóa, bước 3j (từ Release 3). Còn mục chốt kỳ Chặn chưa đạt ở FIN-19 FIN_Chot ky (FIN-19 QT-23): hệ thống không khóa, hiện "Kỳ 02/2027 của Mindra còn 2 mục chốt kỳ chưa đạt. Hãy mở Chốt kỳ", kèm tên từng mục và liên kết tới Chốt kỳ. Kỳ đã khóa mở ở Chốt kỳ hiện kết quả lúc khóa, không chạy lại (FIN-19 QT-23 e).
- Khóa, bước 3k (chỉ ở Release 2, khi có FIN-09 FIN_Doanh thu va phai thu). Còn chứng từ Chờ hóa đơn có ngày hạch toán trong kỳ: hệ thống vẫn khóa được, hộp khóa kỳ hiện dòng cần chú ý "Kỳ 02/2027 của Mindra còn 2 chứng từ Chờ hóa đơn. Nên gắn hóa đơn", kèm liên kết. Thiếu tệp XML hóa đơn gốc không chặn khóa kỳ. Từ Release 3 dòng này nằm trong hộp ở bước 3j.
- Khóa, bước 3l (từ Release 2, khi có FIN-22 FIN_Mua hang). Còn nghiệm thu Chờ xác nhận, hoặc Đã xác nhận kết quả Đạt hoặc Đạt một phần mà chưa ghi sổ (FIN-22 QT-29a f): hệ thống không khóa, hiện "Kỳ 02/2027 của Mindra còn 3 nghiệm thu chưa ghi sổ. Hãy xử lý các nghiệm thu rồi khóa kỳ", kèm liên kết.
- Khóa, bước 4a. Khóa kỳ này làm một đề nghị mở lại đang chờ mất hiệu lực (QT-20.3 c). Hộp thoại xác nhận hiện "Kỳ 12/2027 đang có đề nghị mở lại chờ Tổng giám đốc xác nhận. Khóa kỳ 01/2028 sẽ làm đề nghị đó hết hiệu lực. Vẫn khóa?", với hai nút "Vẫn khóa" và "Không" (QT-93 d). Người dùng xác nhận thì hệ thống khóa kỳ và chuyển đề nghị sang Hết hiệu lực. Hệ thống gửi tin Lark cho người đề nghị và Tổng giám đốc.
- Khóa, bước 4b. Kỳ còn dòng tiền Chưa phân loại: hộp thoại có thêm dòng cảnh báo vàng "Kỳ 12/2027 còn 2 dòng tiền Chưa phân loại, tổng 7.500.000 đ. Khóa kỳ thì không sửa được chỉ tiêu nữa. Hãy sửa chỉ tiêu trước khi khóa kỳ" (QT-92). Người dùng chọn một trong hai cách. Một là bấm "Mở danh sách dòng tiền Chưa phân loại" để sửa chỉ tiêu ở FIN-13 4.14, rồi quay lại khóa kỳ. Hai là bấm "Khóa kỳ" luôn: kỳ vẫn khóa, dòng lịch sử khóa kỳ ghi số dòng và tổng tiền còn Chưa phân loại (QT-92 d). Liên kết mở danh sách dòng tiền Chưa phân loại chỉ hiện với người có quyền Xem ở FIN-13, như liên kết "Xem sổ" (4.1 bước 5).
- Khóa, bước 5a. Lỗi giữa chừng: hệ thống hủy toàn bộ thao tác, kỳ vẫn Đang mở. Hệ thống hiện "Khóa kỳ không thành công, dữ liệu chưa thay đổi. Hãy thử lại".
- Khóa, quá hạn. Đến **hạn khóa kỳ** mà kỳ chưa khóa: mỗi tuần hệ thống gửi thông báo kiểm soát cho Tổng giám đốc (QT-86). Thông báo kèm số ngày quá hạn và các điều kiện khóa chưa đạt.

Mở lại kỳ:

- Mở lại, bước 1a. Người dùng không có quyền Mở lại kỳ trên FIN-02 tại công ty: không thấy nút "Mở lại kỳ". Không có quyền nghĩa là người dùng không giữ **vai trò** nào đang bật ô quyền Mở lại. Gọi thẳng chức năng thì hệ thống từ chối, hiện "Bạn không có quyền mở lại kỳ tại Mindra. Hãy liên hệ quản trị viên" (QT-67), và ghi một dòng nhật ký Bị từ chối (FIN-01 QT-34h).
- Mở lại, bước 1c. Kỳ đang Đang mở, ví dụ hai người cùng bấm "Mở lại kỳ" và người đầu đã mở xong: không có nút "Mở lại kỳ". Gọi thẳng chức năng thì hệ thống hiện "Kỳ 12/2027 đang mở. Hãy tải lại trang", không làm gì.
- Mở lại, bước 1b. Kỳ đã có đề nghị mở lại đang chờ: không có nút "Mở lại kỳ". Gọi thẳng chức năng thì hệ thống hiện "Kỳ 12/2027 đã có đề nghị mở lại đang chờ Tổng giám đốc xác nhận", không tạo đề nghị thứ hai.
- Mở lại, bước 2a. Còn kỳ sau đang Đã khóa: hệ thống không mở, hiện "Chỉ mở lại được kỳ đã khóa sau cùng. Hãy mở lại kỳ 12/2027 trước".
- Mở lại, bước 2b. Kỳ nằm trước kỳ đầu tiên dùng Finny: không có nút "Mở lại kỳ" (QT-14.1, QT-20.1). Gọi thẳng chức năng thì hệ thống từ chối, không mở. Hệ thống hiện "Kỳ 06/2027 nằm trước kỳ đầu tiên dùng Finny nên không mở lại được. Hãy chọn kỳ từ 07/2027 trở đi".
- Mở lại, bước 3a. Để trống lý do: hệ thống không mở, hiện "Chưa nhập lý do mở lại kỳ. Hãy nhập lý do, nêu rõ bút toán cần sửa".
- Mở lại, bước 4a. Kỳ thuộc năm đã điền ngày phát hành báo cáo tài chính năm, và người mở không giữ vai trò Tổng giám đốc: thỏa cả hai điều kiện này. Ví dụ người mở là Kế toán trưởng. Khi đó hệ thống lưu đề nghị mở lại ở trạng thái Chờ xác nhận, hiện "Đã gửi Tổng giám đốc xác nhận mở lại kỳ 12/2027 của Hoàn Long". Kỳ vẫn Đã khóa cho tới khi Tổng giám đốc xác nhận (QT-20.2, QT-83). Tổng giám đốc từ chối thì kỳ giữ Đã khóa, người đề nghị nhận tin (Bảng 3.1 dòng 17). Người đề nghị bấm "Rút đề nghị" thì hiện "Đã rút đề nghị mở lại kỳ 12/2027 của Hoàn Long", kỳ giữ Đã khóa. Hộp "Mở lại kỳ" của kỳ thuộc năm đã phát hành gợi ý ô Lý do: "Nêu số bút toán cần sửa và lý do phải nộp lại báo cáo tài chính". Tổng giám đốc xác nhận thì hệ thống làm bước 4 đến 6 của luồng mở lại. Thông báo kiểm soát gửi Tổng giám đốc công ty còn lại, không gửi người vừa xác nhận (QT-84 g; Bảng 3.1 dòng 27). Người đề nghị nhận tin Lark (Bảng 3.1 dòng 17). Kế toán trưởng đứng tên nhận tin dòng 19 nếu không phải người đề nghị. Người mở là Tổng giám đốc thì không cần bước này.
- Mở lại, bước 4b. Khi Tổng giám đốc bấm xác nhận, người đề nghị không còn quyền Mở lại kỳ (QT-20.3 a): hệ thống không mở lại, kỳ vẫn Đã khóa. Hệ thống hiện "Không xác nhận được: Kế toán trưởng không còn quyền Mở lại kỳ tại Hoàn Long. Hãy từ chối yêu cầu hoặc chờ người đề nghị xử lý". Kỳ liền sau được khóa trong lúc chờ thì đề nghị đã Hết hiệu lực ngay lúc khóa (luồng khóa, bước 4a) và không còn nút xác nhận (QT-20.3 c).

Xem lịch sử và kiểm tra sổ:

- Kiểm tra sổ, bước 4a. Hai mã khác nhau: hệ thống xử lý như lần kiểm tra hằng đêm thấy lệch (FIN-13 QT-31 f, FIN-21 QT-33.1 a). Công ty chưa có sự cố chưa giải quyết cùng loại kiểm thì hệ thống mở sự cố sửa dữ liệu (FIN-21 QT-33.1 a). Hệ thống gửi thông báo kiểm soát nêu kỳ và người bấm (QT-84). Hệ thống ghi nhật ký. Đã có sự cố như vậy thì không mở thêm, không gửi lại thông báo. Màn hình hiện "Sổ kỳ 12/2027 đã bị thay đổi sau khi khóa kỳ: mã kiểm tra sổ không khớp. Hệ thống đã mở sự cố và báo Tổng giám đốc".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kỳ 12/2027 của Hoàn Long Đã khóa, kỳ 01/2028 đang mở. | Ghi sổ, hoặc sửa thẳng trên phiếu gốc một bút toán có ngày hạch toán 20/12/2027. | Hệ thống không cho làm (QT-17). Muốn sửa thì Kế toán trưởng mở lại kỳ 12/2027 và nhập lý do (QT-20.1 c). |
| 2 | Kỳ 01/2027 là kỳ của tháng đầu tiên Mindra có thao tác thật trên Finny. Các điều kiện khác đã đạt. Giám đốc Mindra chưa xác nhận đã xem báo cáo ngoại lệ tháng 01/2027. | Kế toán trưởng khóa kỳ 01/2027. | Không khóa. Hệ thống hiện "Báo cáo ngoại lệ kỳ 01/2027 của Mindra chưa được Tổng giám đốc xác nhận đã xem. Hãy nhờ Tổng giám đốc xác nhận rồi khóa kỳ" (QT-66 g). |
| 3 | Trưởng bộ phận nhân sự giữ vai trò Nhân sự và Quản lý ở Hoàn Long. | Mở danh sách kỳ của Hoàn Long. | Không thấy nút "Khóa kỳ". |
| 4 | Tổng giám đốc Hoàn Long giữ vai trò Tổng giám đốc ở Hoàn Long. | Mở danh sách kỳ, mở lại kỳ 12/2027 và nhập lý do. | Kỳ về Đang mở. Không thấy nút "Khóa kỳ", không sửa được danh mục. Thông báo kiểm soát gửi Tổng giám đốc công ty còn lại, không gửi người mở (QT-84 j). |
| 5 | Lịch sử khóa kỳ đã có dòng. | Một người dùng bất kỳ tìm cách sửa hoặc xóa một dòng lịch sử. | Không có thao tác nào cho phép (QT-21). |
| 6 | Năm 2027 đã điền ngày phát hành 28/03/2028. Đề nghị mở lại kỳ 12/2027 của Hoàn Long đang Chờ xác nhận. | Tổng giám đốc Hoàn Long xác nhận, hoặc từ chối. | Xác nhận: kỳ về Đang mở. Từ chối: kỳ giữ Đã khóa. Xác nhận: người đề nghị nhận tin dòng 17; Kế toán trưởng đứng tên nhận tin dòng 19 khi không phải người đề nghị. Từ chối: chỉ người đề nghị nhận tin dòng 17. Kiểm cùng FIN-21 FIN_Nhat ky va kiem toan. |
| 7 | Như dòng 6. | Kế toán trưởng rút đề nghị. | Đề nghị chuyển sang Đã rút, hiện "Đã rút đề nghị mở lại kỳ 12/2027 của Hoàn Long", kỳ giữ Đã khóa. Kiểm cùng FIN-21. |
| 8 | Ma trận quyền ở FIN-01. | Quản trị viên tìm cách bật ô Mở lại ở hàng FIN-02 cho vai trò Quản trị, rồi cho vai trò Kế toán. | Ô của vai trò Quản trị bị khóa, không bật được. Bật cho vai trò Kế toán thì được; người giữ vai trò Kế toán từ đó thấy nút "Mở lại kỳ". Kiểm cùng FIN-01. |
| 9 | Một vai trò có quyền Khóa kỳ nhưng không được bật ô Mở lại ở hàng FIN-02. | Người giữ vai trò đó mở danh sách kỳ. | Không thấy nút "Mở lại kỳ" (QT-67). Kiểm cùng FIN-01 FIN_Quan tri va phan quyen. |
| 10 | Báo cáo ngoại lệ tháng 03/2027 của Hoàn Long đã được xác nhận đã xem ngày 08/04/2027. Ngày 10/05/2027 kỳ 03/2027 được mở lại, ghi thêm một bút toán. | Kế toán trưởng khóa lại kỳ 03/2027. | Khóa được, không cần xác nhận lại báo cáo tháng 03/2027. Việc mở lại và bút toán thêm nằm trong báo cáo ngoại lệ tháng 05/2027 (QT-85 b). |
| 11 | Giám đốc Mindra giữ quyền Mở lại kỳ ở Mindra. | Giám đốc Mindra mở lại kỳ 09/2027 của Mindra. | Thông báo kiểm soát gửi thêm Tổng giám đốc Hoàn Long và Kế toán trưởng đứng tên của Mindra. Kế toán trưởng nhận thêm tin Lark nhắc khóa lại (QT-84 f). |
| 12 | Người chỉ có quyền Xem ở Hoàn Long. | Mở danh sách kỳ năm 2027, bấm "Lịch sử" và "Kiểm tra sổ" ở kỳ 11/2027. | Xem được lịch sử, kiểm tra sổ được. Không thấy nút "Khóa kỳ", "Mở lại kỳ". |
| 13 | Kỳ 01/2027 của Mindra còn 2 dòng tiền Chưa phân loại, tổng 7.500.000 đ. Các điều kiện khác đã đạt. | Kế toán trưởng bấm "Khóa kỳ". | Hộp khóa kỳ hiện đúng câu cảnh báo vàng ở bước 4b. Nút "Khóa kỳ" vẫn bấm được. Dòng lịch sử ghi 2 dòng tiền Chưa phân loại, tổng 7.500.000 đ (QT-92). |
| 14 | Release 3. Kỳ 02/2027 của Mindra còn 2 mục chốt kỳ Chặn chưa đạt. | Kế toán trưởng bấm "Khóa kỳ". | Không khóa. Hệ thống hiện câu ở bước 3j kèm tên 2 mục. Kiểm cùng FIN-19. |
| 15 | Kỳ 12/2027 đã được người khác mở lại, đang Đang mở. | Người thứ hai bấm "Mở lại kỳ" hoặc gọi thẳng chức năng. | Hệ thống hiện "Kỳ 12/2027 đang mở. Hãy tải lại trang", không tạo đề nghị. |
| 16 | Người không có quyền Khóa kỳ ở Hoàn Long. | Gọi thẳng việc khóa kỳ 12/2027. | Hệ thống không khóa, hiện "Bạn không có quyền làm việc này. Hãy liên hệ quản trị viên" và ghi nhật ký Bị từ chối (mục 2.3, dòng 14). |
| 17 | Kỳ 02/2027 của Mindra không có bút toán nào đã có số. | Kế toán trưởng khóa kỳ 02/2027. | Khóa được. Kỳ có mã kiểm tra sổ tính từ danh sách rỗng nối với mã kỳ 01/2027 (QT-22 k). |
| 18 | Hoàn Long chưa mở năm 2028. | Người lập phiếu ghi bút toán có ngày hạch toán 05/01/2028. | Hệ thống không nhận, hiện "Chưa có kỳ cho ngày 05/01/2028. Hãy mở năm tài chính 2028" (QT-17 f). |
| 19 | Mindra chưa khai báo Kế toán trưởng (f), đồng thời có sự cố sửa dữ liệu Đang mở (h). | Kế toán trưởng Hoàn Long bấm "Khóa kỳ" cho kỳ 01/2027 của Mindra. | Hộp thoại 3i hiện đủ sáu điều kiện. Dòng (f) ghi Chưa đạt kèm câu "Mindra chưa khai báo kế toán trưởng…". Dòng (h) ghi Chưa đạt kèm câu "Mindra đang có sự cố sửa dữ liệu chưa giải quyết…". Cả hai cùng hiện, không dừng ở (f). Nút "Khóa kỳ" mờ. |

**Bảng 4.4 Dữ liệu nhập khi khóa và mở lại kỳ**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | **Kỳ kế toán** | Cố định theo dòng đang thao tác | Chữ, dạng tháng/năm, chỉ xem | Có | Kỳ 12/2027 |
| 2 | Thao tác | Khóa kỳ hoặc Mở lại kỳ, theo nút đã bấm | Chữ, chỉ xem | Có | Mở lại kỳ |
| 3 | Lý do | Bắt buộc khi mở lại kỳ. Chữ nhắc trong ô: "Nêu số bút toán cần sửa, không ghi số tiền." Không bắt buộc khi khóa | Chữ, nhiều dòng, tối đa 1.000 ký tự | Tùy trường 2 | Bổ sung hóa đơn tiền điện tháng 12/2027 về muộn |

Sơ đồ luồng của use case này nằm trên trang Release 0, dựng từ luồng chính và luồng ngoại lệ ở trên.



Màu ô cho biết ai làm. Ô đỏ là chặn, không lưu. Mã như 3a, X1d là luồng ngoại lệ ở trên.

**Sơ đồ luồng: Khóa kỳ**

```mermaid
flowchart TD
S([Người có quyền Khóa kỳ bấm Khóa kỳ ở một kỳ Đang mở]) --> S2{"Kỳ đã Đã khóa<br/>do lệnh trước?"}
S2 -->|Có| S3["Không làm gì, hiện kỳ đã khóa,<br/>hãy tải lại trang<br/>QT-93"]:::x --> E0([Kết thúc]):::e
S2 -->|Không| B["Chạy ngay một lượt đối soát số dư<br/>FIN-13 QT-55"]:::s
B --> C["Kiểm tất cả sáu điều kiện rồi báo một lần:<br/>a. mọi kỳ trước đã khóa<br/>b. hết bút toán nháp trong kỳ<br/>d. đối soát vừa chạy xong, không có dòng lệch chưa xử lý<br/>f. công ty đã khai báo Kế toán trưởng<br/>g. báo cáo ngoại lệ của kỳ đã được Tổng giám đốc xác nhận đã xem<br/>h. không có sự cố sửa dữ liệu chưa giải quyết<br/>QT-66, QT-18"]:::s
C --> D{"Đạt cả<br/>sáu điều kiện?"}
D -->|Không| X1["Không khóa. Hộp thoại hiện đủ sáu điều kiện Đạt hoặc Chưa đạt,<br/>dòng chưa đạt kèm câu báo và liên kết, nút Khóa kỳ mờ.<br/>Đối soát chạy lỗi thì báo chưa chạy xong, bấm lại sau.<br/>Khóa, bước 3a đến 3i"]:::x
D -->|Có| D2{"Từ Release 2, 3: còn nghiệm thu chưa ghi sổ (3l)<br/>hoặc mục chốt kỳ Chặn chưa đạt (3j)?"}
D2 -->|Có| X3["Không khóa, hiện câu báo kèm liên kết.<br/>Khóa, bước 3j, 3l"]:::x
D2 -->|Không| W["Hộp xác nhận liệt kê sáu điều kiện Đạt.<br/>Chỉ Release 2: chứng từ Chờ hóa đơn hiện dòng cần chú ý,<br/>không chặn, Khóa, bước 3k"]:::s
W --> W0{"Kỳ còn dòng tiền<br/>Chưa phân loại?<br/>QT-92"}
W0 -->|Có| W1["Thêm dòng cảnh báo vàng: số dòng, tổng tiền.<br/>Liên kết mở danh sách dòng tiền ở FIN-13<br/>chỉ hiện với người có quyền Xem ở FIN-13.<br/>Không chặn khóa. Khóa, bước 4b"]:::s --> P
W0 -->|Không| P{"Kỳ trước đang có đề nghị mở lại<br/>chờ xác nhận?<br/>QT-20.3"}
P -->|Có| P1["Hộp hỏi khóa sẽ làm đề nghị hết hiệu lực,<br/>nút Vẫn khóa và Không.<br/>Khóa, bước 4a"]:::s --> F
P -->|Không| F{"Nhập lý do nếu cần.<br/>Bấm Khóa kỳ?"}
F -->|Không| F0["Không đổi gì"]:::s --> E1([Kết thúc]):::e
F -->|Khóa| G["Kỳ thành Đã khóa, ghi người khóa, thời điểm.<br/>Tính mã kiểm tra sổ nối các bút toán đã có số<br/>của kỳ với mã của kỳ liền trước. Tự đưa vào lưu trữ<br/>tệp chỉ gắn với chứng từ của kỳ<br/>QT-22, FIN-21 QT-28"]:::s
G -->|Lỗi giữa chừng| X2["Hủy toàn bộ, kỳ vẫn Đang mở.<br/>Khóa, bước 5a"]:::x
G --> H{"Kỳ cuối của<br/>chu kỳ đánh số?<br/>QT-74"}
H -->|Có| H1["Đóng các dãy số chứng từ<br/>của chu kỳ đó"]:::s --> H2
H -->|Không| H2{"Kỳ cuối năm?<br/>QT-18"}
H2 -->|Có| H3["Mang số dư sang năm sau, không lập bút toán;<br/>năm sau chưa mở thì mang lúc mở"]:::s --> P2
H2 -->|Không| P2{"Có đề nghị mở lại<br/>đang chờ ở kỳ trước?"}
P2 -->|Có| P3["Đề nghị chuyển Hết hiệu lực, gửi tin Lark<br/>cho người đề nghị và Tổng giám đốc<br/>QT-20.3"]:::s --> I
P2 -->|Không| I["Ghi lịch sử Khóa kỳ kèm mã, nhật ký Khóa kỳ.<br/>Có dòng tiền Chưa phân loại thì dòng lịch sử ghi số dòng, tổng tiền,<br/>vào báo cáo ngoại lệ. Hiện Đã khóa kỳ, chọn sẵn dòng kỳ<br/>QT-21, QT-62, QT-92, QT-85, QT-93"]:::s
I --> J["Gửi thông báo kiểm soát kèm mã cho Tổng giám đốc.<br/>Mã khác lần khóa trước thì kèm danh sách<br/>bút toán thêm, sửa, hủy<br/>QT-84, QT-22"]:::s
J --> K{"Mọi kỳ của năm<br/>đã khóa?<br/>QT-23"}
K -->|Có| K1["Năm chuyển Đã khóa"]:::s --> E2([Kết thúc]):::e
K -->|Không| E3([Kết thúc]):::e
Q([Tới hạn khóa kỳ mà kỳ chưa khóa]) --> Q1["Mỗi tuần gửi thông báo kiểm soát cho Tổng giám đốc:<br/>số ngày quá hạn, điều kiện chưa đạt. Khóa, quá hạn<br/>QT-86"]:::s --> E4([Kết thúc]):::e

class Q e
classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Mở lại kỳ**

```mermaid
flowchart TD
S([Bấm Mở lại kỳ ở một kỳ Đã khóa]) --> A{"Giữ vai trò đang bật ô quyền<br/>Mở lại tại công ty?<br/>QT-67"}
A -->|Không| X1["Không có nút; gọi thẳng thì từ chối,<br/>ghi nhật ký Bị từ chối.<br/>Mở lại, bước 1a"]:::x
A -->|Có| A0{"Kỳ đang Đang mở,<br/>người khác vừa mở xong?"}
A0 -->|Có| X7["Không có nút; gọi thẳng thì hiện kỳ đang mở,<br/>hãy tải lại trang, không làm gì.<br/>Mở lại, bước 1c"]:::x
A0 -->|Không| A1{"Kỳ đã có đề nghị mở lại<br/>đang chờ?"}
A1 -->|Có| X6["Không có nút; gọi thẳng thì không tạo đề nghị thứ hai.<br/>Mở lại, bước 1b"]:::x
A1 -->|Không| B{"Kỳ nằm trước kỳ<br/>đầu tiên dùng Finny?<br/>QT-14.1"}
B -->|Có| X2["Không có nút; gọi thẳng thì từ chối.<br/>Mở lại, bước 2b"]:::x
B -->|Không| C{"Là kỳ đã khóa<br/>sau cùng?<br/>QT-20.1"}
C -->|Không| X3["Không mở.<br/>Mở lại, bước 2a"]:::x
C -->|Có| D["Nhập lý do, nêu số bút toán cần sửa,<br/>không ghi số tiền, bấm Mở lại kỳ"]:::u
D --> D1{"Có lý do?"}
D1 -->|Không| X4["Không mở.<br/>Mở lại, bước 3a"]:::x
D1 -->|Có| F{"Năm đã điền ngày phát hành báo cáo tài chính<br/>và người mở không giữ vai trò Tổng giám đốc?<br/>QT-20.2"}
F -->|Có| F1["Lưu đề nghị Chờ xác nhận, hiện Đã gửi Tổng giám đốc<br/>xác nhận, kỳ vẫn Đã khóa.<br/>Mở lại, bước 4a<br/>QT-83"]:::s
F -->|Không| G
F1 --> F2{"Kết quả<br/>đề nghị?"}
F2 -->|Người đề nghị rút| F5["Đề nghị Đã rút, kỳ giữ Đã khóa,<br/>hiện Đã rút đề nghị mở lại kỳ"]:::u --> E2([Kết thúc]):::e
F2 -->|Tổng giám đốc từ chối| F3["Kỳ giữ Đã khóa,<br/>người đề nghị nhận tin<br/>QT-83"]:::t --> E3([Kết thúc]):::e
F2 -->|Tổng giám đốc xác nhận| F4{"Người đề nghị còn quyền<br/>Mở lại kỳ?<br/>QT-20.3"}
F4 -->|Không| X5["Không mở lại, kỳ vẫn Đã khóa, hiện Không xác nhận được.<br/>Tổng giám đốc từ chối hoặc chờ người đề nghị xử lý.<br/>Mở lại, bước 4b"]:::x
F4 -->|Có| F6["Gửi thông báo kiểm soát cho Tổng giám đốc<br/>công ty còn lại, không gửi người vừa xác nhận;<br/>người đề nghị nhận tin Lark về kết quả<br/>QT-84 g, Bảng 3.1 dòng 17, 27"]:::s --> G
G["Kỳ về Đang mở, xóa người khóa, thời điểm, mã ở kỳ;<br/>mã cũ còn trong lịch sử. Mở lại dãy số chứng từ đã đóng.<br/>Kỳ cuối năm thì số dư mang sang tính lại khi khóa lại<br/>QT-22, QT-74, QT-18"]:::s
G --> H["Ghi lịch sử kèm lý do, nhật ký Mở lại.<br/>Năm đang Đã khóa thì về Đang mở. Hiện Đã mở lại kỳ,<br/>chọn sẵn dòng kỳ<br/>QT-21, QT-23, QT-62, QT-93"]:::s
H --> I["Gửi ngay thông báo kiểm soát cho Tổng giám đốc:<br/>kỳ, người mở, cùng người nhận thêm. Lý do chỉ xem trong Finny<br/>QT-84"]:::s --> I2{"Người mở là người khác<br/>Kế toán trưởng?"}
I2 -->|Có| I3["Kế toán trưởng đứng tên nhận tin Lark nhắc sửa và khóa lại,<br/>không nêu số tiền<br/>FIN-04 QT-22"]:::s --> E1([Kết thúc]):::e
I2 -->|Không| E4([Kết thúc]):::e

classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```

**Sơ đồ luồng: Xem lịch sử và kiểm tra sổ**

```mermaid
flowchart TD
S([Người có quyền Xem bấm Lịch sử ở một kỳ]) --> A["Hiện các lần khóa, mở lại, mới nhất ở trên: thao tác, người làm,<br/>thời điểm, lý do, mã kiểm tra sổ. Dòng Khóa kỳ có mã khác lần khóa liền trước<br/>thì gắn nhãn Sổ đã thay đổi so với lần khóa trước;<br/>dòng Lấy mốc mới sau sự cố không gắn nhãn<br/>QT-21, QT-22"]:::s --> E1([Kết thúc]):::e
T([Bấm Kiểm tra sổ ở một kỳ Đã khóa]) --> T1["Tính lại mã từ các bút toán đang có của kỳ,<br/>so với mã đã lưu<br/>QT-22"]:::s
T1 --> T2{"Hai mã<br/>trùng nhau?"}
T2 -->|Có| T2b{"Kỳ đã lấy mốc mới sau sự cố,<br/>hoặc tính lại theo chuỗi mới?<br/>QT-22"}
T2b -->|Không| T3["Hiện Sổ kỳ khớp với lúc khóa"]:::s --> E2([Kết thúc]):::e
T2b -->|Có| T3b["Hiện sổ khớp với mốc mới và sự cố đã giải quyết,<br/>hoặc khớp, mã đã tính lại theo mốc mới của kỳ trước"]:::s --> E6([Kết thúc]):::e
T2 -->|Không| T4{"Công ty đã có sự cố sửa dữ liệu<br/>chưa giải quyết cùng loại kiểm?<br/>Kiểm tra sổ, bước 4a"}
T4 -->|Chưa| T5["Mở sự cố sửa dữ liệu, gửi thông báo kiểm soát nêu kỳ<br/>và người bấm, ghi nhật ký, hiện sổ đã bị thay đổi sau khi khóa<br/>FIN-21 QT-33.1, QT-84"]:::s --> E3([Kết thúc]):::e
T4 -->|Đã có| T6["Không mở thêm, không gửi lại thông báo,<br/>hiện sổ đã bị thay đổi sau khi khóa"]:::s --> E5([Kết thúc]):::e

class T e
classDef u fill:#dbeafe,stroke:#3f8fd6,color:#1c2330
classDef s fill:#eef0f4,stroke:#7a8599,color:#1c2330
classDef a fill:#fde9d4,stroke:#c77d2e,color:#1c2330
classDef h fill:#f6d6b8,stroke:#b5651d,color:#1c2330
classDef n fill:#d7f2e4,stroke:#2e9e6b,color:#1c2330
classDef k fill:#ebe0fb,stroke:#8e5bd6,color:#1c2330
classDef t fill:#fbdcdc,stroke:#d64b4b,color:#1c2330
classDef x fill:#fde2e2,stroke:#d64b4b,color:#9b1c1c
classDef e fill:#ffffff,stroke:#7a8599,color:#1c2330
class S e
linkStyle default stroke:#3d4a5c,stroke-width:2px
```
