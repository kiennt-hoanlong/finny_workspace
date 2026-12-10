# FIN-01 UC 4.10 Vai trò Xem báo cáo xem cả pháp nhân

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.10 Vai trò Xem báo cáo xem cả pháp nhân

**Chuẩn tham chiếu:** **ISO/IEC 27001**, **nguyên tắc ít quyền nhất** (mục 2.3, thủ tục 4).

**Giống MISA:** **MISA** cũng có **vai trò** chỉ xem báo cáo. Việc chọn **phòng ban** được xem để sang bản sau; ở Release 0, phạm vi xem theo QT-26.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Vai trò Xem báo cáo xem cả pháp nhân. |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Quản trị viên cần gán vai trò Xem báo cáo, để người cần theo dõi số liệu xem được cả công ty mà không sửa được gì. |
| Tác nhân | **Quản trị viên**: **quyền** Sửa trên FIN-01 FIN_Quan tri va phan quyen (QT-33). |
| Mô tả ngắn | Gán vai trò Xem báo cáo giống mọi vai trò khác (4.9). Trên dòng vai trò, hệ thống ghi rõ người này xem toàn bộ **pháp nhân**. |
| Điều kiện kích hoạt | Quản trị viên gán vai trò Xem báo cáo cho một **người dùng** ở 4.9. |
| Điều kiện trước | Như 4.9. <br>Người được gán có tài khoản **đang hoạt động** ở pháp nhân đang hoạt động. |
| Quy tắc áp dụng | QT-26, QT-34 |
| Kết quả | Người dùng xem được **sổ kế toán** và báo cáo của cả pháp nhân, chỉ xem. |
| Kết quả khi không thành công | Như 4.9. |

**Wireframe: Dòng vai trò Xem báo cáo trên trang chi tiết người dùng**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Kiểm toán viên</h4>
      <small>kiemtoan@vidu.vn</small>
    </div>
    <h5 class="wf-sec">Vai trò theo pháp nhân</h5>
    <div class="wf-card">
      <h5>Mindra</h5>
      <table class="wf-t">
        <thead>
          <tr><th>Vai trò</th><th>Ghi chú</th><th>Người gán</th><th>Ngày gán</th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>Xem báo cáo <b class="wf-n">1</b></td><td>Xem báo cáo: toàn bộ pháp nhân <b class="wf-n">2</b></td><td>Quản trị viên</td><td>05/01/2027</td></tr>
        </tbody>
      </table>
    </div>
    <div class="wf-msg info">Chỉ xem, không sửa. Chọn phòng ban được xem có ở bản sau. <b class="wf-n">3</b></div>
  </div>
</div>
<p class="wf-cap">Trạng thái: kiểm toán viên bên ngoài, tài khoản thường (QT-02), vừa được gán vai trò Xem báo cáo tại Mindra ngày 05/01/2027.</p>
```

**Luồng chính**

1. Quản trị viên gán vai trò Xem báo cáo ở 4.9, như mọi vai trò khác.
2. Trên dòng vai trò Xem báo cáo, hệ thống hiện ghi chú "Xem báo cáo: toàn bộ pháp nhân".
3. Dưới bảng vai trò, hệ thống hiện dòng nhắc "Chỉ xem, không sửa. Chọn phòng ban được xem có ở bản sau".
4. Khi người dùng đăng nhập lại, các màn hình sổ kế toán và báo cáo hiện số liệu theo QT-26.

**Luồng ngoại lệ**

1. 4a. Người dùng giữ cả vai trò Quản lý và Xem báo cáo tại một pháp nhân: xem cả pháp nhân (QT-26).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Người giữ cả Quản lý và Xem báo cáo ở Mindra | Mở báo cáo | Thấy số liệu của cả Mindra, không chỉ phòng ban mình làm trưởng phòng (QT-26) |
| 2 | Người chỉ giữ Xem báo cáo ở Mindra | Mở báo cáo và các màn hình sổ kế toán | Không thấy nút ghi nào (QT-26 c) |

