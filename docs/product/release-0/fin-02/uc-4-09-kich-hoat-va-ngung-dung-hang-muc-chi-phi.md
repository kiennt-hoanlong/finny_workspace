# FIN-02 UC 4.9 Kích hoạt và ngừng dùng hạng mục chi phí

> Chép từ đặc tả FIN-02 v1.8 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Kích hoạt và ngừng dùng hạng mục chi phí

| Mục | Nội dung |
| --- | --- |
| Tên use case | Kích hoạt và ngừng dùng hạng mục chi phí |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần chỉ kích hoạt được hạng mục chi phí đã đủ căn cứ và hồ sơ. Mục đích: không khoản chi nào dùng hạng mục thiếu căn cứ. |
| Tác nhân | Người có **quyền** Sửa kích hoạt hạng mục. Người có quyền Xóa **ngừng dùng** và dùng lại hạng mục. |
| Mô tả ngắn | **Hạng mục chi phí** chỉ dùng được trên **chứng từ** sau khi kích hoạt. Hệ thống chỉ cho kích hoạt khi hạng mục có đủ **căn cứ pháp lý**, **điều kiện để chi phí được trừ** và **hồ sơ bắt buộc**. |
| Điều kiện trước | Người dùng đã đăng nhập. Người dùng có quyền Xem trên FIN-02 FIN_Danh muc ke toan tại công ty đang làm việc. Việc ghi dữ liệu cần công ty đang hoạt động (FIN-01 QT-16) và quyền theo từng thao tác (QT-63). Công ty đang ngừng hoạt động thì người dùng chỉ xem (FIN-01 QT-16.2). Hạng mục chi phí đã có (4.8). |
| Điều kiện kích hoạt | Người dùng có quyền Xem trên FIN-02 mở một hạng mục chi phí. Nút "Kích hoạt" chỉ hiện với người có quyền Sửa. Nút "Ngừng dùng", "Dùng lại" chỉ hiện với người có quyền Xóa. |
| Quy tắc áp dụng | QT-02, QT-41, QT-62, QT-63 |
| Kết quả | Hạng mục chuyển từ **Chưa kích hoạt** sang Đang dùng và chọn được trên chứng từ. Hoặc hạng mục chuyển sang Ngừng dùng. |
| Kết quả khi thất bại | Dữ liệu không đổi, hệ thống không ghi nhật ký. Hệ thống hiện câu báo ở luồng ngoại lệ. |

**Wireframe: Chi tiết hạng mục chi phí khi bấm Kích hoạt**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>VP-THUE Thuê văn phòng <span class="wf-chip warn">Chưa kích hoạt</span> <b class="wf-n">3</b></h4>
      <small>Danh mục › Hạng mục chi phí</small>
      <span class="wf-actions">
        <button class="wf-b">Sửa</button>
        <button class="wf-b primary">Kích hoạt</button> <b class="wf-n">1</b>
      </span>
    </div>
    <div class="wf-msg err">Chưa kích hoạt được hạng mục VP-THUE. Còn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi kích hoạt lại <b class="wf-n">2a</b></div>
    <div class="wf-kv">
      <div><span>Nhóm cha</span><b>VP Văn phòng</b></div>
      <div><span>Cấp</span><b>2</b></div>
      <div><span>Tính chất chi phí</span><b>Quản lý</b></div>
      <div><span>Tài khoản chi phí gợi ý</span><b>6427</b></div>
      <div><span>Căn cứ pháp lý <b class="wf-n">2</b></span><b>Luật Thuế thu nhập doanh nghiệp, quy định về khoản chi được trừ</b></div>
      <div><span>Điều kiện để chi phí được trừ <b class="wf-n">2</b></span><b>Có hợp đồng thuê, hóa đơn, thanh toán không dùng tiền mặt</b></div>
      <div><span>Được trừ khi tính thuế thu nhập doanh nghiệp</span><b>Có</b></div>
      <div><span>Số hồ sơ <b class="wf-n">2</b></span><b>0</b></div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: ngày 06/01/2027, bấm "Kích hoạt" khi hạng mục VP-THUE chưa có hồ sơ bắt buộc; hạng mục giữ trạng thái Chưa kích hoạt.</p>
```

**Luồng chính (kích hoạt)**

1. Người có quyền Sửa mở hạng mục đang Chưa kích hoạt, bấm "Kích hoạt".
2. Nhóm cấp 1 chỉ cần mã, tên và **tính chất chi phí** (QT-41). Hạng mục cấp 2 phải thỏa cả ba điều kiện sau (QT-41):
   - Có căn cứ pháp lý.
   - Có điều kiện để chi phí được trừ.
   - Có ít nhất một hồ sơ đánh dấu bắt buộc.
   Hạng mục không được trừ khi tính thuế thì cần căn cứ pháp lý và lý do không được trừ. Hạng mục đó không cần hồ sơ (QT-41 b).
3. Hệ thống chuyển hạng mục sang Đang dùng và ghi nhật ký. Hệ thống hiện "Đã kích hoạt hạng mục VP-THUE".

**Luồng ngừng dùng và dùng lại**

1. Người có quyền Xóa bấm "Ngừng dùng" trên hạng mục Đang dùng. Hệ thống hỏi xác nhận, chuyển hạng mục sang Ngừng dùng và ghi nhật ký.
2. Hạng mục Ngừng dùng không chọn được trên chứng từ mới. Chứng từ cũ giữ nguyên (QT-02).
3. Muốn dùng lại, người có quyền Xóa bấm "Dùng lại". Hệ thống kiểm tra ba điều kiện như bước 2 của luồng chính. Đủ điều kiện thì hệ thống chuyển hạng mục sang Đang dùng và ghi nhật ký.

**Luồng ngoại lệ**

- 2a. Thiếu một hoặc nhiều điều kiện: hệ thống giữ trạng thái Chưa kích hoạt và liệt kê các mục còn thiếu. Hệ thống hiện "Chưa kích hoạt được hạng mục VP-THUE. Còn thiếu hồ sơ bắt buộc. Hãy bổ sung rồi kích hoạt lại". Người dùng bổ sung theo 4.8 rồi kích hoạt lại.
- Dùng lại, bước 3a. Thiếu điều kiện: hệ thống giữ trạng thái Ngừng dùng, hiện thông báo như 2a.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giả định một người chỉ có quyền Tạo trên FIN-02. | Người đó mở một hạng mục Chưa kích hoạt. | Không thấy nút "Kích hoạt". |

**Biểu đồ hoạt động: Kích hoạt hạng mục chi phí**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng mở hạng mục Chưa kích hoạt, bấm Kích hoạt]
    B --> C{Có căn cứ pháp lý?}
    C -- Không --> M[Báo các mục còn thiếu, giữ Chưa kích hoạt]
    C -- Có --> D{Có điều kiện để chi phí được trừ?}
    D -- Không --> M
    D -- Có --> E{Có ít nhất một hồ sơ bắt buộc?}
    E -- Không --> M
    E -- Có --> F[Chuyển hạng mục sang Đang dùng]
    F --> G[Ghi nhật ký, hạng mục chọn được trên chứng từ] --> H([Kết thúc])
    M --> N{Người dùng bổ sung?}
    N -- Có --> P[Sửa hạng mục, thêm hồ sơ] --> B
    N -- Không --> H
```

