# FIN-02 UC 4.11 Khai báo nghiệp vụ mẫu

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.11 Khai báo nghiệp vụ mẫu

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khai báo nghiệp vụ mẫu |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần chỉnh và thêm nghiệp vụ mẫu. Mục đích: Finny gợi ý định khoản đúng cách doanh nghiệp đang hạch toán. |
| Tác nhân | Người có **quyền** Tạo: thêm. Người có quyền Sửa: sửa. Người có quyền Xóa: **ngừng dùng**, dùng lại, xóa. |
| Mô tả ngắn | Người dùng xem và chỉnh 56 **nghiệp vụ mẫu** **nạp sẵn**, thêm nghiệp vụ mẫu mới. Mỗi nghiệp vụ gồm các cặp **tài khoản** Nợ, Có và từ khóa. Hệ thống dùng chúng để gợi ý **định khoản** khi lập **bút toán** (FIN-13 FIN_But toan va so cai). |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 tại công ty, chọn menu "Danh mục › Nghiệp vụ mẫu". Các nút thêm, sửa, kích hoạt, ngừng dùng, xóa chỉ hiện với người có quyền tương ứng. |
| Quy tắc áp dụng | QT-02, QT-04, QT-48, QT-49, QT-62 |
| Kết quả | Nghiệp vụ mẫu ở trạng thái Đang dùng, có ít nhất một dòng định khoản. |
| Kết quả khi thất bại | Dữ liệu không đổi, không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Biểu mẫu Thêm nghiệp vụ mẫu**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Thêm nghiệp vụ mẫu</h4>
      <small>Danh mục › Nghiệp vụ mẫu</small>
    </div>
    <div class="wf-form">
      <div class="wf-f"><label>Mã nghiệp vụ <i>*</i></label><span class="wf-in">NV057</span> <b class="wf-n">2</b></div>
      <div class="wf-f"><label>Loại chứng từ</label><span class="wf-in sel">Ủy nhiệm chi</span></div>
      <div class="wf-f full"><label>Tên nghiệp vụ <i>*</i></label><span class="wf-in">Trả tiền thuê văn phòng bằng chuyển khoản</span></div>
      <div class="wf-f"><label>Hạng mục chi phí</label><span class="wf-in sel">VP-THUE Thuê văn phòng</span></div>
      <div class="wf-f"><label>Từ khóa</label><span class="wf-in">thuê văn phòng, tiền nhà</span></div>
      <div class="wf-f full"><label>Diễn giải</label><span class="wf-in area">Thanh toán tiền thuê văn phòng hằng tháng</span></div>
    </div>
    <div class="wf-card">
      <h5>Dòng định khoản <b class="wf-n">3</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Số thứ tự dòng <i>*</i></th><th>Tài khoản Nợ <i>*</i></th><th>Tài khoản Có <i>*</i></th><th>Cách tính số tiền</th><th>Diễn giải dòng</th></tr>
        </thead>
        <tbody>
          <tr><td class="num">1</td><td><span class="wf-in sel">6427</span></td><td><span class="wf-in sel">1121</span></td><td><span class="wf-in sel">Tiền hàng</span></td><td><span class="wf-in">Tiền thuê chưa thuế</span></td></tr>
          <tr><td class="num">2</td><td><span class="wf-in sel ph">Tài khoản Nợ</span></td><td><span class="wf-in sel ph">Tài khoản Có</span></td><td><span class="wf-in sel ph">Cách tính số tiền</span></td><td><span class="wf-in ph">Diễn giải dòng</span></td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: bước 3, nghiệp vụ mẫu NV057 có một dòng định khoản Nợ 6427, Có 1121; ô tài khoản chỉ hiện tài khoản dùng chung Đang dùng.</p>
```

**Luồng chính**

1. Hệ thống hiện danh sách nghiệp vụ mẫu gồm: mã, tên, **loại chứng từ**, **hạng mục chi phí**, số dòng, nhãn "Nạp sẵn", trạng thái. Người dùng lọc theo loại chứng từ, hạng mục chi phí, trạng thái, nạp sẵn hay tự thêm.
2. Người có quyền Tạo bấm "Thêm nghiệp vụ mẫu", nhập phần chung theo Bảng 4.11a.
3. Người dùng thêm các dòng định khoản theo Bảng 4.11b, bấm "Lưu". Ô tài khoản Nợ, tài khoản Có chỉ hiện **tài khoản dùng chung** Đang dùng (QT-04).
4. Hệ thống kiểm tra theo các bước 4a đến 4c, lưu ở trạng thái Đang dùng và ghi nhật ký.
5. Người có quyền Sửa sửa một nghiệp vụ, kể cả nghiệp vụ nạp sẵn, cho đúng cách công ty đang **hạch toán**. Hệ thống kiểm tra như bước 4 và ghi nhật ký giá trị trước, sau khi sửa.

**Luồng ngừng dùng và xóa**

1. Người có quyền Xóa bấm "Ngừng dùng" trên một nghiệp vụ. Nghiệp vụ **Ngừng dùng** không còn được đưa vào gợi ý định khoản. Bấm "Dùng lại" thì nghiệp vụ trở về Đang dùng.
2. Người có quyền Xóa bấm "Xóa" trên nghiệp vụ tự thêm chưa có bút toán dùng. Hệ thống xóa và ghi nhật ký.

**Luồng ngoại lệ**

- 4a. Mã đã tồn tại: hệ thống hiện "Mã nghiệp vụ mẫu đã tồn tại. Hãy nhập mã khác", không lưu (QT-48).
- 4b. Chưa có dòng nào: hệ thống hiện "Nghiệp vụ mẫu chưa có dòng định khoản. Hãy thêm ít nhất một dòng", không lưu (QT-49).
- 4c. Dòng thiếu tài khoản Nợ hoặc tài khoản Có: hệ thống hiện "Có dòng thiếu tài khoản Nợ hoặc tài khoản Có. Hãy chọn đủ hai tài khoản", không lưu (QT-49).
- Xóa, bước 2a. Nghiệp vụ nạp sẵn: hệ thống hiện "Nghiệp vụ nạp sẵn không xóa được. Hãy ngừng dùng nghiệp vụ này", không xóa (QT-48).
- Xóa, bước 2b. Nghiệp vụ tự thêm đã có bút toán dùng: hệ thống hiện "Nghiệp vụ mẫu đã được dùng nên không xóa được. Hãy ngừng dùng nghiệp vụ này", không xóa (QT-02).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

**Bảng 4.11a Dữ liệu phần chung của nghiệp vụ mẫu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mã nghiệp vụ | Duy nhất (QT-48) | Chữ, tối đa 30 ký tự | Có | NV057 |
| 2 | Tên nghiệp vụ | | Chữ, tối đa 255 ký tự | Có | Trả tiền thuê văn phòng bằng chuyển khoản |
| 3 | Loại chứng từ | Chọn trong **danh mục** loại chứng từ | Ô chọn | Không | Ủy nhiệm chi |
| 4 | Hạng mục chi phí | Chọn trong hạng mục Đang dùng | Ô chọn | Không | VP-THUE Thuê văn phòng |
| 5 | Diễn giải | Mô tả nghiệp vụ | Chữ, nhiều dòng | Không | Thanh toán tiền thuê văn phòng hằng tháng |
| 6 | Từ khóa | Từ để khớp với diễn giải của bút toán khi gợi ý. | Chữ, nhiều dòng | Không | thuê văn phòng, tiền nhà |

**Bảng 4.11b Dữ liệu dòng định khoản của nghiệp vụ mẫu**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Số thứ tự dòng | Không trùng trong một nghiệp vụ | Số nguyên | Có | 1 |
| 2 | Tài khoản Nợ | Chọn trong tài khoản dùng chung | Ô chọn tài khoản | Có | 6427 |
| 3 | Tài khoản Có | Chọn trong tài khoản dùng chung | Ô chọn tài khoản | Có | 1121 |
| 4 | Cách tính số tiền | Phần số tiền của **chứng từ** ghi vào dòng. Ví dụ: tiền hàng hoặc tiền thuế. | Chữ, tối đa 100 ký tự | Không | Tiền hàng |
| 5 | Diễn giải dòng | | Chữ, nhiều dòng | Không | Tiền thuê chưa thuế |

