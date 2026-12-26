---
name: test-design
description: Thiết kế test case có hệ thống từ yêu cầu (user story, use case, biểu đồ tuần tự, đặc tả API, form) bằng các kỹ thuật phân vùng, giá trị biên, bảng quyết định, chuyển trạng thái, đồng thời và lỗi phụ thuộc. Dùng khi viết test case, test plan, file TC, khi rà coverage của bộ test có sẵn, hoặc khi được hỏi "đã đủ edge case chưa".
---

# Test design

Rút test case bằng kỹ thuật, không nghĩ theo cảm tính. Mục tiêu là bộ case **ít nhất** phủ **mọi** vùng, biên, quy tắc và chuyển trạng thái. Nhiều case hơn không có nghĩa là tốt hơn.

Skill này chỉ nói cách tìm case. Định dạng file, cách đặt ID, nơi lưu, cách chạy do skill hoặc quy ước của dự án quyết định.

## Bước 1. Liệt kê đối tượng cần kiểm

Đọc mọi nguồn yêu cầu có trong phạm vi, rồi lập danh sách theo các nhóm sau. Nhóm nào không có thì ghi "không có", đừng bỏ trống.

| Nhóm | Tìm ở đâu |
| --- | --- |
| Điểm vào | Màn hình, endpoint, lệnh, việc chạy theo lịch, webhook |
| Trường nhập | Form, DTO, schema, tham số query, tệp tải lên |
| Quy tắc nhiều điều kiện | Câu "nếu… và… thì…", bảng quyền, điều kiện hiện nút |
| Thực thể có vòng đời | Mọi thứ có cột trạng thái hoặc ngày chuyển trạng thái |
| Mốc thời gian | Hạn, số ngày, giờ chạy việc, múi giờ, cuối tháng |
| Trạng thái dùng chung | Ràng buộc duy nhất, bộ đếm, số dư, khoá, hàng đợi |
| Phụ thuộc bên ngoài | Email, thanh toán, lưu tệp, cache, API khác |
| Danh sách | Phân trang, lọc, sắp xếp, tìm kiếm |
| Phân quyền và phạm vi dữ liệu | Vai trò, chủ sở hữu, tenant, tài khoản bị khoá |
| Nhánh của biểu đồ | Mỗi `alt`, `opt`, `else`, `loop`, `break` trong biểu đồ tuần tự |

## Bước 2. Áp kỹ thuật cho từng đối tượng

| Đối tượng | Kỹ thuật | Case sinh ra |
| --- | --- | --- |
| Trường nhập | **Phân vùng tương đương**: liệt kê vùng hợp lệ và mọi vùng sai (rỗng, chỉ khoảng trắng, sai định dạng, sai kiểu, khác hoa thường, unicode và ký tự đặc biệt, thừa trường). Mỗi vùng một giá trị đại diện | Một case cho mỗi vùng |
| Con số, độ dài, ngày, cỡ tệp, số trang | **Giá trị biên hai giá trị**: đúng biên và lệch một bước ra ngoài, ở cả hai đầu. Dùng ba giá trị (thêm một bước vào trong) khi phép so sánh dễ lệch, như `>` và `>=`. Gồm cả giới hạn nội bộ đặc tả không nói (page size, batch, độ dài cột) | 2 đến 3 case mỗi biên |
| Quy tắc nhiều điều kiện | **Bảng quyết định**: hàng là điều kiện rồi kết quả, cột là tổ hợp. Gộp các cột có kết quả do một điều kiện quyết định | Một case mỗi cột còn lại |
| Thực thể có vòng đời | **Ma trận trạng thái × thao tác**: mỗi ô ghi cho phép (sang trạng thái nào) hay cấm. Phủ mọi chuyển hợp lệ ít nhất một lần; chuỗi hai chuyển liên tiếp khi trạng thái có thể bị hỏng | Một case mỗi chuyển hợp lệ, **một case mỗi ô cấm** |
| Mốc thời gian | Hôm qua, hôm nay, ngày mai; đúng mốc N và N±1; nửa đêm theo múi giờ nghiệp vụ so với UTC; cuối tháng, ngày nhuận; việc chạy theo lịch bị lỡ một lần | Theo biên |
| Trạng thái dùng chung | **Đồng thời**: hai request cùng lúc, bấm hai lần, gửi lại sau timeout, việc chạy hai lần hoặc hai tiến trình cùng lúc, lỗi giữa chừng rồi chạy lại | Ít nhất một case cho mỗi quy tắc chỉ đúng nhờ database hoặc khoá |
| Phụ thuộc bên ngoài | Lỗi, hết thời gian chờ, trả dữ liệu sai dạng | Một case mỗi phụ thuộc trên đường ghi |
| Danh sách | Biên: rỗng, một phần tử, đúng page size, page size + 1, trang cuối + 1; lọc không ra kết quả | Theo biên |
| Phân quyền | Bảng quyết định vai trò × phạm vi × thao tác; thêm tự thao tác trên dữ liệu của chính mình, và dữ liệu của tenant khác | Một case mỗi cột |
| Nhánh của biểu đồ | Mỗi nhánh trong phạm vi | Ít nhất một case |

Sau cùng mới thêm case theo kinh nghiệm (error guessing) cho những chỗ kỹ thuật không chạm tới.

## Bước 3. Ô không có câu trả lời là lỗi của yêu cầu

Khi một ô trong bảng quyết định hoặc ma trận trạng thái mà yêu cầu không nói kết quả:

- Không tự đoán kết quả mong đợi.
- Ghi thành câu hỏi mở cho người viết yêu cầu, kèm ô cụ thể ("đề nghị đã rút thì có từ chối được không?").
- Cột tưởng "không thể xảy ra" cũng hỏi lại trước khi bỏ: thường là có thể.

## Bước 4. Viết case

- **Mỗi case sai một thứ.** Hai trường sai cùng lúc thì không biết lỗi do trường nào.
- **Không lặp vùng.** Ba giá trị trong cùng một vùng là hai case thừa.
- **Kết quả mong đợi phải quan sát được**: thứ hiện trên màn hình, mã trả về, dòng dữ liệu, tác dụng phụ (email gửi đi, phiên kết thúc, dòng nhật ký). Kiểm cả thứ **không** được xảy ra khi bị từ chối (không lưu, không gửi).
- **Thao tác là việc người dùng hoặc client làm**, không phải hàm nội bộ.
- **Phân loại** theo quy ước dự án. Nếu dự án không có quy ước: luồng chính là happy; đúng biên, đồng thời, thời gian, tổ hợp hiếm là edge; vùng sai, ô cấm, thiếu quyền, phụ thuộc lỗi là error.

## Bước 5. Ghi bảng coverage cùng bộ case

Đặt bảng này ở đầu file test case (hoặc nơi dự án quy định). Báo coverage theo số vùng, biên, cột, ô đã phủ, không theo số case.

```markdown
| Kỹ thuật | Đối tượng | Đã phủ | Case |
| --- | --- | --- | --- |
| Biên | Số ngày báo trước: 90, 91 | 2/2 | E08 |
| Trạng thái × thao tác | Đơn hàng: 5 trạng thái × 4 thao tác | 9/9 chuyển, 11/11 ô cấm | H03, R04–R14 |
| Bảng quyết định | Giảm giá: thành viên × đơn ≥ 50 | 3/4 cột | H05, E02, R03 |
| Ngoài phạm vi | Nhánh opt "nhắc lại 08:00" | — | Làm ở story khác |
| Câu hỏi mở | Từ chối đề nghị đã rút? | — | Chờ trả lời |
```

Mọi đối tượng ở bước 1 phải có mặt trong bảng: có case, hoặc nằm ở "Ngoài phạm vi" hay "Câu hỏi mở" kèm lý do.

## Lỗi hay gặp

- Chỉ đi luồng đúng của vòng đời, bỏ qua các ô cấm. Đó là nơi lỗi hay nằm nhất.
- Có biên của đặc tả nhưng quên giới hạn nội bộ (page size, độ dài cột, cỡ request).
- Kiểm quy tắc duy nhất hay bộ đếm bằng một request tuần tự; lỗi chỉ hiện khi hai request chạy cùng lúc.
- Ngày tính theo UTC trong khi nghiệp vụ dùng giờ địa phương.
- Lặng lẽ bỏ nhánh hay cột "không cần" thay vì ghi vào "Ngoài phạm vi".
- Báo "có 80 case" như thể đó là coverage.

## Checklist

- [ ] Bước 1 có đủ 10 nhóm, nhóm trống ghi "không có"
- [ ] Mỗi trường nhập: vùng hợp lệ và mọi vùng sai, mỗi vùng một case
- [ ] Mỗi giới hạn số, độ dài, ngày, cỡ: biên hai phía, gồm giới hạn nội bộ
- [ ] Mỗi quy tắc nhiều điều kiện: bảng quyết định, ô thiếu thành câu hỏi
- [ ] Mỗi vòng đời: ma trận trạng thái × thao tác, mọi ô cấm có case
- [ ] Mỗi quy tắc dựa vào trạng thái dùng chung: có case đồng thời
- [ ] Mỗi phụ thuộc bên ngoài trên đường ghi: có case lỗi hoặc timeout
- [ ] Mỗi nhánh biểu đồ trong phạm vi: có case
- [ ] Bảng coverage đủ mọi đối tượng, kể cả ngoài phạm vi và câu hỏi mở
