# FIN-04 UC 4.9 Tự liên kết tài khoản Lark

> Chép từ đặc tả FIN-04 v1.15 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Tự liên kết tài khoản Lark

| Mục | Nội dung |
| --- | --- |
| Tên use case | Tự liên kết tài khoản Lark |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Mỗi người dùng cần tự liên kết tài khoản Lark của mình, để nhận được thông báo cả khi email trên Finny khác email trên Lark. Không ai làm thay được việc này. |
| Tác nhân | **Người dùng** Finny |
| Mô tả ngắn | Người dùng tự ghép tài khoản Finny của mình với **tài khoản Lark** của mình. Nhờ vậy người dùng nhận được **thông báo** cả khi email trên Finny khác email trên Lark. **Quản trị viên** không làm thay được việc này. |
| Điều kiện kích hoạt | Người dùng đã đăng nhập Finny, chọn "Liên kết tài khoản Lark" ở menu tài khoản (góc phải trên cùng). |
| Điều kiện trước | Người dùng đã đăng nhập Finny. Đã có **kết nối** Lark. |
| Quy tắc áp dụng | QT-16, QT-26, QT-30, QT-32, QT-35, QT-37 |
| Kết quả | Có một **liên kết mã** loại Người dùng ở **kết nối** Lark, người tạo là chính người dùng đó. Nếu thay một liên kết cũ thì tài khoản Lark cũ được báo và Tổng giám đốc nhận **thông báo kiểm soát**. |
| Kết quả khi không thành công | Không lưu liên kết nào; liên kết cũ, nếu có, giữ nguyên. |

**Wireframe: Hộp thoại liên kết tài khoản Lark**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Liên kết tài khoản Lark</h4>
      <small>Menu tài khoản › Liên kết tài khoản Lark</small> <b class="wf-n">1</b>
    </div>
    <div class="wf-kv">
      <div><span>Tài khoản Lark đang liên kết</span><b>Chưa liên kết</b></div> <b class="wf-n">2</b>
    </div>
    <div class="wf-foot"><button class="wf-b primary">Đăng nhập Lark</button> <b class="wf-n">3</b></div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Xác nhận liên kết</h5>
  <p>Liên kết tài khoản Finny của bạn với tài khoản Lark của Kế toán trưởng (ktt.lark@hoanlong.vn)? <b class="wf-n">4</b></p>
  <p><small>Mã người dùng Lark: ou_3b7e92a1</small></p>
  <div class="wf-foot"><button class="wf-b">Không</button><button class="wf-b primary">Xác nhận</button> <b class="wf-n">5</b></div>
</div>
<p class="wf-cap">Trạng thái: sáng 15/01/2027, Kế toán trưởng vừa đăng nhập Lark ở bước 3, Lark trả về tài khoản có tên hiển thị "Kế toán trưởng", email ktt.lark@hoanlong.vn, mã ou_3b7e92a1. Người đã liên kết thì ô bước 2 hiện "Kế toán trưởng (ktt.lark@hoanlong.vn, ou_3b7e92a1)" và nút đổi tên thành "Đổi tài khoản Lark".</p>
```

**Luồng chính**

1. Người dùng chọn "Liên kết tài khoản Lark" ở menu tài khoản.
2. Hệ thống hiện tài khoản Lark đang liên kết với người dùng gồm tên hiển thị, email Lark và mã, ví dụ "Kế toán trưởng (ktt.lark@hoanlong.vn, ou_3b7e92a1)", hoặc "Chưa liên kết". Đã liên kết thì nút có tên "Đổi tài khoản Lark"; chưa liên kết thì nút có tên "Đăng nhập Lark".
3. Người dùng bấm nút và đăng nhập trên trang của Lark. Finny luôn yêu cầu Lark hiện màn hình đăng nhập hoặc chọn tài khoản, kể cả khi trình duyệt đang có phiên Lark. Lý do: trên máy dùng chung, Lark có thể trả ngay phiên của người khác.
4. Lark trả về mã người dùng Lark, tên hiển thị và email Lark. Hệ thống kiểm tra 5a, 5c và tổ chức Lark ngay lúc này, trước khi hỏi. Chỉ nhận mã người dùng thuộc tổ chức Lark của ứng dụng Finny (QT-08 a). Đạt thì hệ thống hỏi "Liên kết tài khoản Finny của bạn với tài khoản Lark của Kế toán trưởng (ktt.lark@hoanlong.vn)?", mã ou_3b7e92a1 ghi ở dòng phụ, nút "Không" và "Xác nhận".
5. Người dùng bấm "Xác nhận". Hệ thống lưu liên kết mã loại Người dùng ở kết nối Lark, người tạo là chính người dùng. Hệ thống ghi **nhật ký truy cập** (QT-30, QT-37) và hiện "Đã liên kết tài khoản Lark".

**Luồng ngoại lệ**

- 3a. Chưa có kết nối Lark: nút "Đăng nhập Lark" không bấm được, hiện "Chưa có kết nối Lark. Hãy báo quản trị viên".
- 3b. Người dùng tự hủy trên trang của Lark, hoặc bấm "Không" ở hộp xác nhận: không lưu gì, hệ thống quay về màn hình ở bước 2, không có câu báo.
- 3c. Đăng nhập Lark không thành công, hoặc tài khoản không thuộc tổ chức Lark của công ty: không lưu, hiện "Không liên kết được tài khoản Lark. Tài khoản phải thuộc tổ chức Lark của công ty. Hãy báo quản trị viên nếu cần". Ví dụ: kiểm toán viên đăng nhập bằng tài khoản Lark của công ty kiểm toán.
- 5a. Tài khoản Lark này đã liên kết với một người dùng Finny khác: hiện "Tài khoản Lark này đã liên kết với một người dùng Finny khác. Hãy đăng nhập đúng tài khoản Lark của mình hoặc báo quản trị viên", không lưu (QT-16, QT-37). Kiểm tra này chạy ở bước 4, trước khi hỏi xác nhận.
- 5b. Người dùng đã có liên kết với một tài khoản Lark khác: liên kết mới thay liên kết cũ. Hệ thống báo cho tài khoản Lark cũ và gửi thông báo kiểm soát cho Tổng giám đốc (QT-35, QT-37). Người đổi là Tổng giám đốc thì tin kiểm soát không gửi cho chính người đó (QT-35 b). Công ty không còn Tổng giám đốc khác thì gửi người kế tiếp theo FIN-01 QT-46.7 b.
- 5c. Tài khoản Lark vừa đăng nhập đúng là tài khoản đang liên kết: không lưu gì, không ghi nhật ký, không gửi tin, hiện "Tài khoản Lark này đã liên kết với bạn". Kiểm tra này chạy ở bước 4.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ.

