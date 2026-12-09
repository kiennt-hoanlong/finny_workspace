# FIN-02 UC 4.18 Xuất Sổ Nhật ký chung sang MISA

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.18 Xuất Sổ Nhật ký chung sang MISA

| Mục | Nội dung |
| --- | --- |
| Tên use case | Xuất Sổ Nhật ký chung sang MISA |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần xuất bút toán đã ghi sổ của một kỳ ra tệp Excel đúng mẫu nhập chứng từ của MISA. Mục đích: đưa số liệu Finny vào MISA ngay từ Release 0 mà không phải gõ lại. |
| Tác nhân | Người có **quyền** Xuất dữ liệu trên FIN-02 FIN_Danh muc ke toan tại công ty. Quyền này **nạp sẵn** cho vai trò Kế toán và **Kế toán trưởng**. Ở cả hai công ty, người giữ quyền này là Kế toán trưởng. |
| Mô tả ngắn | Release 0 chưa có **chuyển sổ** (FIN-20 FIN_Chuyen so MISA). Vì vậy kế toán lấy các **bút toán** đã **ghi sổ** của một **kỳ kế toán** trên Finny ra một tệp Excel. Tệp theo đúng mẫu nhập **chứng từ** của **MISA**. Số hiệu **tài khoản** trong tệp đã đổi sang **tài khoản MISA**. Kế toán tự nhập tệp vào MISA. Bút toán không đổi được sang MISA nằm ở một trang riêng để nhập tay. |
| Điều kiện trước | Phải thỏa cả bốn điều: <br>- Người dùng đã đăng nhập. <br>- **Công ty** đang làm việc đang hoạt động (FIN-01 QT-16). <br>- Người dùng có quyền Xuất dữ liệu trên FIN-02 tại công ty đó. <br>- Kỳ được chọn có ít nhất một bút toán Đã ghi sổ không phải bút toán **số dư đầu kỳ**. |
| Điều kiện kích hoạt | Người dùng chọn menu "Danh mục › Ánh xạ tài khoản MISA", rồi bấm "Xuất Sổ Nhật ký chung sang MISA". Nút này chỉ hiện với người có quyền Xuất dữ liệu. |
| Quan hệ | Use case dùng dữ liệu của **Ánh xạ tài khoản** sang MISA (4.6) và bút toán của FIN-13. |
| Quy tắc áp dụng | QT-28 đến QT-30, QT-32, QT-63, QT-89 |
| Kết quả | Hệ thống tạo một lượt xuất mới và một tệp Excel tải về. Hệ thống ghi một dòng **nhật ký truy cập** với hành động Xuất dữ liệu. |
| Kết quả khi thất bại | Hệ thống không tạo lượt xuất, không có tệp, và hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Hộp thoại Xuất Sổ Nhật ký chung sang MISA**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head"><h4>Xuất Sổ Nhật ký chung sang MISA</h4><small>Danh mục › Ánh xạ tài khoản MISA</small></div>
    <div class="wf-card">
      <div class="wf-form">
        <div class="wf-f"><label>Pháp nhân</label><span class="wf-in ro">Mindra</span></div>
        <div class="wf-f"><label>Kỳ kế toán <i>*</i></label><span class="wf-in sel">01/2027</span> <b class="wf-n">2</b></div>
        <div class="wf-f full"><span class="wf-chk">Chỉ bút toán chưa có trong lượt xuất nào</span></div>
      </div>
      <div class="wf-msg err">Tài khoản 221 chưa xác nhận ánh xạ MISA. Hãy xác nhận ánh xạ trước khi xuất · <u>Mở quy tắc chuyển của 221</u> <b class="wf-n">3a</b></div>
      <div class="wf-foot"><button class="wf-b primary">Xuất tệp</button> <b class="wf-n">3</b></div>
    </div>
    <div class="wf-card">
      <h5>Các lượt xuất trước <b class="wf-n">6</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Lượt</th><th>Kỳ</th><th>Người xuất</th><th>Thời điểm</th><th>Số bút toán</th><th>Số dòng</th><th>Phải nhập tay</th><th>Tệp</th></tr>
        </thead>
        <tbody>
          <tr><td colspan="8">Chưa có lượt xuất nào</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3, ngày 05/02/2027 Kế toán trưởng xuất kỳ 01/2027 của Mindra nhưng tài khoản 221 còn Chưa chọn nên bị chặn (3a), nên Mindra chưa có lượt xuất nào. Ô "Chỉ bút toán chưa có trong lượt xuất nào" mặc định không đánh dấu (QT-89 j). Liên kết ở câu báo mở thẻ Quy tắc chuyển tài khoản, lọc sẵn tài khoản 221.</p>
```

**Luồng chính**

1. Người dùng bấm "Xuất Sổ Nhật ký chung sang MISA". Hệ thống mở hộp thoại với công ty đang làm việc. Hộp thoại hiện các lượt xuất trước của công ty đó.
2. Người dùng chọn một kỳ kế toán. Kỳ đang mở hay đã khóa đều chọn được. Kỳ đã có lượt xuất thì người dùng đánh dấu được "Chỉ bút toán chưa có trong lượt xuất nào" (QT-89 j).
3. Người dùng bấm "Xuất tệp". Hệ thống lấy các bút toán Đã ghi sổ và Đã bị đảo có **ngày hạch toán** trong kỳ. Bút toán số dư đầu kỳ không được lấy (QT-89 b). Sau đó hệ thống kiểm tra mọi tài khoản trên các dòng đều đã có quy tắc chuyển được xác nhận (QT-30, QT-89 d).
4. Hệ thống đổi **số hiệu tài khoản** Finny của từng dòng sang tài khoản MISA. Hệ thống dùng quy tắc chuyển đang hiệu lực ở ngày hạch toán (QT-28, QT-89 c). Bút toán có dòng ghi vào tài khoản có **cách chuyển** Không chuyển được đưa sang trang "Nhập tay vào MISA" (QT-29, QT-89 e).
5. Hệ thống lập tệp Excel hai trang; kỳ đã có lượt xuất thì có thêm trang "So với lượt trước" (QT-89 f, j). Trang thứ nhất có cột "Lượt xuất đầu tiên". Hệ thống lưu một lượt xuất mới, mang số lượt tiếp theo, kèm tệp (QT-89 g). Hệ thống ghi nhật ký truy cập với hành động Xuất dữ liệu (QT-89 h). Cuối cùng hệ thống tải tệp về máy và hiện "Đã xuất 48 bút toán của kỳ 01/2027, 2 bút toán phải nhập tay vào MISA".
6. Người dùng xem lại hoặc tải lại tệp của các lượt xuất trước ở danh sách lượt xuất. Danh sách này cũng hiện ở màn hình Ánh xạ tài khoản MISA cho mọi người có quyền Xem, chỉ đọc. Chỉ người có quyền Xuất dữ liệu tải lại được tệp (QT-89 k).

**Luồng ngoại lệ**

- 1a. Người dùng không có quyền Xuất dữ liệu, ví dụ Tổng giám đốc Hoàn Long: người dùng không thấy nút "Xuất Sổ Nhật ký chung sang MISA" (QT-63). Người đó vẫn xem được danh sách lượt xuất ở màn hình Ánh xạ tài khoản MISA, không thấy nút "Tải tệp" (QT-89 k).
- 3a. Có dòng ghi vào tài khoản mà quy tắc chuyển còn Chưa chọn: hệ thống không xuất, không tạo lượt xuất. Hệ thống hiện mỗi tài khoản giữ quy tắc Chưa chọn một dòng, ví dụ "Tài khoản 221 chưa xác nhận ánh xạ MISA. Hãy xác nhận ánh xạ trước khi xuất" (QT-89 d). Dòng ghi vào tài khoản con theo quy tắc cấp trên (QT-30 g) thì câu báo nêu cả tài khoản trên dòng. Ví dụ: "Tài khoản 521 (dòng ghi 5213) chưa xác nhận ánh xạ MISA. Hãy xác nhận ánh xạ trước khi xuất". Mỗi dòng kèm liên kết mở thẻ Quy tắc chuyển tài khoản, lọc sẵn tài khoản đó.
- 3b. Kỳ không có bút toán nào để xuất: hệ thống không xuất, hiện "Kỳ 03/2027 chưa có bút toán đã ghi sổ để xuất. Hãy chọn kỳ khác"
- 3c. Mọi bút toán của kỳ đều phải nhập tay: hệ thống vẫn xuất. Trang thứ nhất chỉ có dòng tiêu đề. Trang "Nhập tay vào MISA" có đủ các bút toán.
- 5a. Lỗi giữa chừng khi lập tệp: hệ thống không tạo lượt xuất, không tải tệp, hiện "Xuất tệp không thành công, chưa tạo lượt xuất. Hãy thử lại".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Kỳ 01/2027 của Mindra đã khóa và đã xuất một lần. | Kế toán trưởng sửa thẳng quy tắc chuyển của một tài khoản có trong kỳ. | Hệ thống hỏi xác nhận theo 4.6 bước 4c; xác nhận thì sửa được. Nút "Đổi từ ngày" hiện trên quy tắc này (QT-32 c, QT-89 i). |
| 2 | Kế toán trưởng đã xuất kỳ 01/2027 của Mindra một lần. | Xuất lại kỳ đó. | Danh sách có hai lượt xuất. Lượt cũ vẫn tải lại được tệp cũ. Không có nút xóa lượt xuất (QT-89 g). |
| 3 | Kỳ 03/2027 của Hoàn Long đã xuất ở lượt 3. Ngày 10/05/2027 kỳ được mở lại, thêm một bút toán rồi khóa lại. | Xuất lại kỳ 03/2027, đánh dấu "Chỉ bút toán chưa có trong lượt xuất nào". | Trang thứ nhất chỉ có bút toán vừa thêm, cột "Lượt xuất đầu tiên" để trống. Trang "So với lượt trước" liệt kê bút toán đó là bút toán mới (QT-89 j). |
| 4 | Như dòng 3. | Xuất lại kỳ 03/2027, không đánh dấu. | Tệp có đủ bút toán của kỳ. Các bút toán cũ có "Lượt xuất đầu tiên" là 3 (QT-89 j). |
| 5 | Người chỉ có quyền Xem ở Hoàn Long. | Mở "Danh mục › Ánh xạ tài khoản MISA". | Thấy phần "Các lượt xuất trước", không thấy nút "Tải tệp" và nút xuất (QT-89 k). |

**Bảng 4.18 Nội dung tệp xuất**

| STT | Trang, cột | Mô tả | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- |
| 1 | Trang 1, Ngày hạch toán | Ngày hạch toán của bút toán | Ngày, dạng ngày/tháng/năm | 12/01/2027 |
| 2 | Trang 1, **Ngày chứng từ** | Ngày chứng từ của bút toán | Ngày, dạng ngày/tháng/năm | 12/01/2027 |
| 3 | Trang 1, **Số chứng từ** | **Số bút toán** Finny | Chữ, tối đa 30 ký tự | BT-2027-00012 |
| 4 | Trang 1, Diễn giải | Diễn giải của **dòng bút toán** | Chữ | Trả tiền vật tư Minh An |
| 5 | Trang 1, Tài khoản Nợ, Tài khoản Có | Số hiệu tài khoản MISA sau khi đổi (QT-89 c). | Chữ, tối đa 20 ký tự | 3311, 1121 |
| 6 | Trang 1, Số tiền | Số tiền quy đổi của dòng | Số, đồng Việt Nam | 25.000.000 |
| 7 | Trang 1, Đối tượng | Mã **đối tác** hoặc nhân viên của dòng, nếu có | Chữ | DT00125 |
| 8 | Trang 2 "Nhập tay vào MISA" | Mỗi bút toán có số bút toán, ngày hạch toán, diễn giải. Mỗi dòng có **tài khoản Finny**, bên Nợ hoặc Có, số tiền (QT-89 e) | Như trang 1, tài khoản là số hiệu Finny | BT-2027-00020, 31/01/2027, Nợ 8212 |
| 9 | Trang 1, Lượt xuất đầu tiên | Số lượt xuất đầu tiên chứa bút toán; để trống nếu bút toán chưa có trong lượt nào. Đặt sau các cột theo mẫu MISA (QT-89 j) | Số nguyên | 3 |
| 10 | Trang 3 "So với lượt trước" | Chỉ có khi kỳ đã có lượt xuất. Mỗi dòng có số bút toán, ngày hạch toán và một nhãn: Mới, Đã đảo hoặc Đã hủy (QT-89 j) | Chữ | BT-2027-00125, 28/03/2027, Mới |

Thứ tự và tên cột của trang 1 theo đúng mẫu tệp nhập chứng từ nghiệp vụ khác của MISA mà công ty đang dùng. Bảng trên chỉ nêu các thông tin bắt buộc phải có.

**Biểu đồ hoạt động: Xuất Sổ Nhật ký chung sang MISA**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng chọn kỳ và bấm Xuất tệp]
    B --> C[Lấy bút toán đã ghi sổ của kỳ, trừ số dư đầu kỳ]
    C --> D{Có bút toán?}
    D -- Không --> E[Báo kỳ chưa có bút toán để xuất] --> Z([Kết thúc])
    D -- Có --> F{Mọi tài khoản đã xác nhận ánh xạ MISA?}
    F -- Không --> G[Báo từng tài khoản chưa xác nhận, không xuất] --> Z
    F -- Có --> H[Đổi số hiệu tài khoản theo quy tắc chuyển]
    H --> I[Bút toán có tài khoản Không chuyển sang trang Nhập tay vào MISA]
    I --> J[Lập tệp Excel, lưu lượt xuất, ghi nhật ký]
    J --> Z
```

