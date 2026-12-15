# FIN-13 UC 4.5 Sửa bút toán đã ghi sổ thẳng trên phiếu gốc, hủy và ghi đảo khi quy định bắt buộc

> Chép từ đặc tả FIN-13 v1.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-15. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Sửa bút toán đã ghi sổ thẳng trên phiếu gốc, hủy và ghi đảo khi quy định bắt buộc

| Mục | Nội dung |
| --- | --- |
| Tên use case | Sửa bút toán đã ghi sổ thẳng trên phiếu gốc, hủy và ghi đảo khi quy định bắt buộc |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần sửa thẳng bút toán ghi sai khi kỳ chưa khóa, không phải lập thêm bút toán đảo hay chênh lệch. Tổng giám đốc cần biết ai sửa gì, lúc nào, vì sao, và số trước, số sau. |
| Tác nhân | Người có quyền Sửa, hủy bút toán đã ghi sổ (QT-25 a). Người có quyền Ghi sổ: ghi đảo. Hệ thống: lưu lịch sử, tính lại số dư. |
| Mô tả ngắn | Bút toán **Đã ghi sổ** ở kỳ chưa khóa được sửa thẳng, kể cả sai số tiền. Lý do bắt buộc. Nhật ký giữ bản trước và bản sau. Bút toán ghi nhầm hoàn toàn thì hủy. **Ghi đảo** chỉ dùng khi quy định bắt buộc phải đảo. Kỳ đã khóa thì phải mở lại kỳ trước. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty đang hoạt động (FIN-01 QT-16). Bút toán Đã ghi sổ thỏa các điều kiện ở QT-25. |
| Điều kiện kích hoạt | Người dùng mở bút toán ở Sổ Nhật ký chung (4.7) và bấm "Sửa", "Hủy bút toán" hoặc "Ghi đảo". |
| Quy tắc áp dụng | QT-02, QT-19, QT-21, QT-23, QT-24, QT-25, QT-26, QT-27, QT-28, QT-29, QT-31, QT-32, QT-33, QT-43, QT-60, QT-63, QT-64, QT-71, QT-77, QT-78 |
| Kết quả | Bút toán giữ số, nội dung mới, số dư tính lại, mã kiểm tra mới; lịch sử sửa có một dòng; không gửi thông báo cho Tổng giám đốc. Hủy thì bút toán Đã hủy, cũng không gửi thông báo; cả sửa thẳng và hủy đều có dòng trong báo cáo ngoại lệ hằng tháng (QT-71 b). Ghi đảo thì có bút toán đảo và bút toán gốc Đã bị đảo, Tổng giám đốc nhận thông báo kiểm soát. |
| Kết quả khi không thành công | Bút toán và số dư giữ nguyên, không ghi lịch sử. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Luồng chính: Sửa thẳng**

1. Người dùng mở bút toán Đã ghi sổ ở Sổ Nhật ký chung (4.7) và bấm "Sửa". Hệ thống kiểm tra điều kiện ở QT-25: quyền, kỳ chưa khóa, năm chưa phát hành báo cáo tài chính, loại bút toán, chưa có bút toán đảo trỏ về, chưa có chứng từ khác dựa vào.
2. Hệ thống mở biểu mẫu như 4.2, điền sẵn nội dung đang ghi sổ. Số bút toán, số chứng từ, công ty, loại chứng từ không sửa được (QT-63).
3. Người dùng sửa nội dung và nhập **lý do sửa**, bắt buộc.
4. Người dùng bấm "Lưu". Hệ thống kiểm tra cùng lúc như 4.4 bước 3 đến 7: ngày hạch toán thuộc kỳ đang mở, tổng Nợ bằng tổng Có, chứng từ, đối tượng, nguồn tiền. Thiếu tệp thì không chặn, chỉ giữ hoặc gắn nhãn "Thiếu tệp" (QT-11). Có lỗi thì hiện mọi lỗi cùng lúc và không lưu.
5. Hệ thống làm một thao tác trọn vẹn (QT-32): ghi lịch sử sửa với bản trước, bản sau, người sửa, thời điểm, lý do (QT-27); trừ phần cũ, cộng phần mới vào số dư (QT-33); tính lại mã kiểm tra bút toán (QT-31); gắn lại chỉ tiêu lưu chuyển tiền (QT-78); cập nhật thống kê gợi ý định khoản (QT-43). Bút toán vẫn Đã ghi sổ, giữ số bút toán và số chứng từ.
6. Bút toán đã xuất sang MISA thì hệ thống đánh dấu "Cần xuất lại" (QT-26 f).
7. Hệ thống ghi nhật ký truy cập (QT-60), hiện "Đã sửa bút toán BT-2027-00002" và mở lại trang chi tiết.

**Luồng chính: Hủy bút toán**

1. Người dùng bấm "Hủy bút toán" trên bút toán đủ điều kiện ở QT-25, nhập lý do (bắt buộc) và xác nhận trong hộp thoại. Hủy chỉ dùng khi ghi nhầm hoàn toàn; sai khi nhập thì dùng "Sửa".
2. Hệ thống lưu lịch sử như QT-27, chuyển bút toán sang Đã hủy, trừ lại số dư, giữ số bút toán và số chứng từ (QT-28). Bút toán đã nằm trong một lượt xuất sang MISA thì hệ thống đánh dấu "Cần xuất lại" (QT-28 f).
3. Hệ thống ghi nhật ký, hiện "Đã hủy bút toán BT-2027-00003". Việc hủy không gửi tin cho Tổng giám đốc nhưng có dòng trong báo cáo ngoại lệ hằng tháng (QT-71 b).

**Luồng chính: Ghi đảo khi quy định bắt buộc**

1. Người có quyền Ghi sổ bấm "Ghi đảo (quy định bắt buộc)" trên bút toán Đã ghi sổ. Hệ thống hỏi ngày hạch toán của bút toán đảo (thuộc kỳ đang mở), lý do "Quy định bắt buộc phải đảo", căn cứ quy định (bắt buộc nhập) và tệp căn cứ đính kèm (QT-21 a, j; QT-23).
2. Hệ thống lập bút toán đảo loại Đảo, ghi ngược toàn bộ bút toán gốc, ghi sổ ngay và đổi bút toán gốc sang Đã bị đảo trong cùng thao tác (QT-21 b, c).
3. Hệ thống ghi nhật ký, gửi thông báo kiểm soát cho Tổng giám đốc (Bảng 3.1 dòng 3), hiện "Đã đảo bút toán BT-2027-00010 bằng bút toán BT-2027-00011".
4. Cần ghi lại bút toán đúng thì người có quyền Tạo bấm "Lập lại bút toán đúng" (QT-77).

**Luồng ngoại lệ**

1. 1a. Người dùng không có quyền Sửa, hủy bút toán đã ghi sổ: không có nút "Sửa" và "Hủy bút toán". Người không có quyền Ghi sổ không có nút "Ghi đảo".
2. 1b. Kỳ của bút toán đã khóa: hiện "Kỳ 01/2027 đã khóa. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi sửa" (QT-02, QT-25 c).
3. 1c. Năm của bút toán đã phát hành báo cáo tài chính: hiện "Năm 2026 đã phát hành báo cáo tài chính. Hãy lập bút toán sửa sai sót ghi vào năm đang mở" (QT-24, QT-25 d).
4. 1d. Bút toán loại Đảo, Kết chuyển, Hệ thống tự sinh, hoặc có chứng từ nguồn: không có nút "Sửa"; đầu trang hiện câu ở QT-26 e (QT-26).
5. 1e. Bút toán đang có bút toán đảo ở Nháp trỏ về: hiện "BT-2027-00010 đang có bút toán đảo chờ ghi sổ. Hãy ghi sổ hoặc xóa bút toán đảo đó trước" (QT-21 g).
6. 1f. Ngày hạch toán của bút toán đảo thuộc năm không còn kỳ đang mở: hiện "Năm 2026 không còn kỳ đang mở. Hãy nhờ người có quyền Mở lại kỳ 12/2026 ở FIN-02 mở lại kỳ" (QT-24.1 d).
7. 1g. Bút toán đã có chứng từ khác dựa vào, ví dụ dòng sao kê đã khớp mà người dùng bấm "Hủy bút toán": hiện "Bút toán BT-2027-00020 đã có dòng sao kê khớp vào. Hãy gỡ khớp dòng sao kê trước khi hủy" (QT-25 f). Bấm "Sửa" số tiền thì hệ thống tự gỡ khớp dòng sao kê (FIN-10 QT-28 b). Release 0 chưa có trường hợp này.
8. 3a. Chưa nhập lý do: hiện "Bạn chưa nhập lý do sửa. Hãy nhập lý do rồi bấm Lưu"; không lưu (QT-19 c).
9. 3b. Không có thay đổi nào: hiện "Bút toán chưa có thay đổi nào. Hãy sửa nội dung rồi bấm Lưu".
10. 4a. Tổng Nợ khác tổng Có, thiếu chứng từ, thiếu đối tượng: hiện câu như 4.4 ngoại lệ 4a đến 6c; không lưu. Thiếu tệp không chặn lưu (4.4 ngoại lệ 7a đến 7c).
11. 4b. Người khác vừa sửa hoặc hủy cùng bút toán: hiện "Bút toán vừa được người khác sửa. Hãy tải lại rồi sửa"; không lưu.
12. 5a. Lỗi giữa chừng: hiện "Chưa sửa được, bút toán giữ nguyên. Hãy thử lại sau ít phút"; không số nào đổi (QT-32).
13. 6a. Bút toán đã xuất MISA: sửa xong hiện "Đã sửa bút toán BT-2027-00002. Bút toán đã xuất sang MISA nên được đánh dấu Cần xuất lại" (QT-26 f).
14. 7a. Từ Release 1, phiếu đã duyệt mà sửa số tiền hoặc đối tác: phiếu quay về Chờ duyệt, hiện "Phiếu đã duyệt, sửa số tiền hoặc đối tác nên phải duyệt lại". Sửa chữ thì không duyệt lại (QT-64 a).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới ghi các lần kiểm đủ năm phần: trạng thái, câu báo, tin gửi, nhật ký, số liệu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | BT-2027-00002 của Mindra ghi 20.000.000 đ, kỳ 01/2027 chưa khóa. | Kế toán trưởng bấm "Sửa", đổi hai dòng thành 25.000.000 đ, lý do "Nhập sai số tiền ủy nhiệm chi", bấm "Lưu". | Trạng thái vẫn Đã ghi sổ, số BT-2027-00002 giữ nguyên. Hiện "Đã sửa bút toán BT-2027-00002". Không gửi thông báo kiểm soát. Nhật ký có bản trước 20.000.000 đ và bản sau 25.000.000 đ. 331 Minh An dư Có 95.000.000 đ; 112 dư Nợ 775.000.000 đ. |
| 2 | Như dòng 1, kỳ 01/2027 đã khóa. | Mở BT-2027-00002. | Không sửa được; hiện "Kỳ 01/2027 đã khóa. Hãy nhờ người có quyền Mở lại kỳ ở FIN-02 mở lại kỳ rồi sửa". Không tin gửi, không nhật ký sửa, số dư không đổi. |
| 3 | BT-2027-00003 ghi nhầm khoản chi cá nhân 4.000.000 đ. | Kế toán trưởng bấm "Hủy bút toán", lý do "Ghi nhầm khoản chi cá nhân". | Trạng thái Đã hủy, giữ số BT-2027-00003. Hiện "Đã hủy bút toán BT-2027-00003". Không gửi thông báo kiểm soát. Nhật ký có dòng hủy kèm lý do. 111 dư Nợ trở về 50.000.000 đ; bút toán hiện ở bảng kê bút toán đã hủy. |
| 4 | BT-2027-00001 đã xuất sang MISA (Release 3). | Kế toán trưởng sửa số tiền. | Bút toán có nhãn "Cần xuất lại". Hiện câu ở ngoại lệ 6a. Báo cáo ngoại lệ tháng có dòng sửa thẳng. |
| 5 | Doanh thu đã ghi nhận và xuất hóa đơn, quy định bắt buộc không còn ghi nhận. | Kế toán trưởng bấm "Ghi đảo (quy định bắt buộc)", nhập căn cứ. | Có bút toán đảo mới Đã ghi sổ; bút toán gốc Đã bị đảo. Giám đốc nhận thông báo kiểm soát (Bảng 3.1 dòng 3). Số dư của hai bút toán triệt tiêu nhau. |
| 6 | Người giữ vai trò Tổng giám đốc mở bút toán Đã ghi sổ. | Tìm nút sửa. | Không có nút "Sửa", "Hủy bút toán", "Ghi đảo" (QT-61 b). |
| 7 | Bút toán Đã ghi sổ nhưng không nhập lý do. | Bấm "Lưu". | Hiện "Bạn chưa nhập lý do sửa. Hãy nhập lý do rồi bấm Lưu". Bút toán, số dư giữ nguyên; không tin, không nhật ký. |
| 8 | BT-2027-00003 của Mindra đã nằm trong lượt xuất MISA kỳ 01/2027, kỳ chưa khóa. | Kế toán trưởng bấm "Hủy bút toán", lý do "Ghi nhầm khoản chi cá nhân"; sau đó xuất lại kỳ 01/2027 sang MISA. | Sau khi hủy: bút toán Đã hủy, có nhãn "Cần xuất lại" ở bảng kê bút toán đã hủy. Không gửi thông báo kiểm soát. Tệp xuất lại không có BT-2027-00003 ở trang thứ nhất; trang "So với lượt trước" có BT-2027-00003 với nhãn Đã hủy. Sau lượt xuất đó, nhãn mất (QT-28 f). |
