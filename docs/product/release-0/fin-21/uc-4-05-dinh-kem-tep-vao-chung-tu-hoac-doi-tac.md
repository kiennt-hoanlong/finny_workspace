# FIN-21 UC 4.5 Đính kèm tệp vào chứng từ hoặc đối tác

> Chép từ đặc tả FIN-21 v1.16 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.5 Đính kèm tệp vào chứng từ hoặc đối tác

| Mục | Nội dung |
| --- | --- |
| Tên use case | Đính kèm tệp vào chứng từ hoặc đối tác |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Kế toán trưởng cần gắn tệp vào chứng từ, đối tác. Nhờ vậy chứng từ đủ hồ sơ ghi sổ và tra cứu được về sau. Tải tệp trùng nội dung thì cần được cảnh báo, để không lưu hai lần và phát hiện một hóa đơn dùng cho nhiều chứng từ. Bút toán có Phiếu kế toán do hệ thống lập cần có sẵn bảng tính căn cứ, không phải tải lên. |
| Tác nhân | Người có **quyền** Sửa **bản ghi được gắn tệp** |
| Mô tả ngắn | Người dùng tải tệp lên và gắn vào một **chứng từ** hoặc một **đối tác**. Với chứng từ, tệp thường là **chứng từ gốc** như hóa đơn, hợp đồng. Với đối tác, tệp là giấy phép kinh doanh, hợp đồng khung. Tệp đã có trong **kho tệp** thì dùng lại được, không phải lưu hai lần. |
| Điều kiện kích hoạt | Người dùng mở phần "Tệp đính kèm" ở trang chi tiết của một **chứng từ còn sửa được** hoặc của một đối tác. Người dùng có quyền Sửa ở **phân hệ** của **bản ghi** đó: FIN-13 FIN_But toan va so cai với **bút toán**, FIN-03 FIN_Danh ba doi tac với đối tác. |
| Điều kiện trước | Người dùng đã đăng nhập. Công ty của chứng từ đang hoạt động. Chứng từ còn sửa được (QT-18). Người dùng có quyền Sửa ở phân hệ của bản ghi. |
| Quy tắc áp dụng | QT-14 đến QT-18, QT-20, QT-22, QT-29, QT-30, QT-31, QT-35 |
| Kết quả | Tệp được lưu trong kho tệp, gắn với bản ghi, có **hạn lưu trữ**. |
| Kết quả khi không thành công | Không lưu được tệp: không có tệp mới, không có liên kết, không có **dòng nhật ký**. |

**Wireframe: Phần Tệp đính kèm của bút toán, thêm tệp và hộp thoại tệp trùng nội dung**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head">
      <h4>Bút toán BT-2027-00013 <span class="wf-chip">Nháp</span></h4>
    </div>
    <div class="wf-tabs"><span>Thông tin chung</span><span>Các dòng Nợ Có</span><span class="on">Tệp đính kèm (0)</span><span>Bút toán liên quan</span><span>Lịch sử bỏ ghi sổ</span><span>Lịch sử thay đổi</span></div>
    <p>Chưa có tệp đính kèm</p>
    <div class="wf-msg warn">Loại chứng từ này bắt buộc có tệp gốc mới ghi sổ được</div>
    <div class="wf-up"><button class="wf-b">Thêm tệp</button> Chọn một hoặc nhiều tệp từ máy <b class="wf-n">1</b></div>
    <table class="wf-t">
      <thead>
        <tr><th>Tệp <i>*</i></th><th>Loại hồ sơ <b class="wf-n">2</b></th><th>Ghi chú</th></tr>
      </thead>
      <tbody>
        <tr><td>HD-0001234.pdf</td><td><span class="wf-in sel">Hóa đơn</span></td><td><span class="wf-in">Hóa đơn thuê văn phòng tháng 1</span></td></tr>
      </tbody>
    </table>
    <div class="wf-foot"><button class="wf-b primary">Tải lên</button> <b class="wf-n">3</b></div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Tệp có nội dung giống tệp HD-0001234.pdf đã tải lên ngày 06/01/2027</h5>
  <p>Chứng từ đang gắn tệp này: BT-2027-00012 <b class="wf-n">4a</b></p>
  <div class="wf-foot"><button class="wf-b">Bỏ qua tệp này</button><button class="wf-b">Vẫn tải lên</button><button class="wf-b primary">Dùng tệp đã có</button></div>
</div>
<p class="wf-cap">Trạng thái: bước 4a, tải lại HD-0001234.pdf vào bút toán nháp BT-2027-00013, nội dung trùng tệp đã gắn với BT-2027-00012.</p>
```

**Luồng chính**

1. Người dùng bấm "Thêm tệp", chọn một hoặc nhiều tệp từ máy.
2. Với mỗi tệp, người dùng chọn **loại hồ sơ** và nhập ghi chú nếu cần (Bảng 4.5).
3. Người dùng bấm "Tải lên".
4. Hệ thống tính **mã kiểm tra tệp** của tệp và so với các tệp đã có (QT-16).
5. Hệ thống lưu nội dung tệp vào kho tệp, ghi thông tin tệp. Công ty của tệp lấy theo công ty của chứng từ; tệp gắn đối tác thì không ghi công ty (QT-15).
6. Hệ thống **gắn tệp** với bản ghi, kèm loại hồ sơ và ghi chú.
7. Hệ thống tính hạn lưu trữ của tệp (QT-22).
8. Hệ thống ghi nhật ký (QT-35) và thêm tệp vào danh sách tệp của bản ghi. Hệ thống hiện câu báo, ví dụ "Đã đính kèm 1 tệp".

**Luồng ngoại lệ**

- 1a. Chứng từ không còn sửa được: nút "Thêm tệp" không hiện (QT-18). Bút toán đã **bỏ ghi sổ**, đang ở nháp, thì nút "Thêm tệp" hiện lại cho tới khi bút toán được **ghi sổ** lại.
- 3a. Tệp lớn hơn 20 MB: hiện câu báo, ví dụ "Tệp HopDong-ThueVP-scan.pdf lớn hơn 20 MB. Hãy giảm dung lượng hoặc chia thành nhiều tệp". Hệ thống không tải tệp đó lên.
- 3b. Pháp nhân đang làm việc đã đổi ở tab khác của trình duyệt: hệ thống không tải, không gắn, hiện "Pháp nhân đang làm việc đã đổi ở tab khác. Hãy tải lại trang" (FIN-01 QT-08 e).
- 4a. Nội dung trùng một tệp đã có: với từng tệp trùng, hệ thống hiện hộp thoại báo trùng. Ví dụ: "Tệp có nội dung giống tệp HD-0001234.pdf đã tải lên ngày 06/01/2027". Hộp thoại kèm các bản ghi đang gắn tệp đó mà người dùng có quyền Xem. Người dùng chọn một trong ba nút (QT-16 b):<br>- "Dùng tệp đã có": bỏ qua bước 5, gắn tệp đã có vào bản ghi. Tệp đã có thuộc một công ty mà bản ghi là đối tác thì tệp chuyển thành tệp dùng chung (QT-15).<br>- "Vẫn tải lên": tiếp tục bước 5.<br>- "Bỏ qua tệp này": tệp không được lưu, không được gắn, không sinh dòng nhật ký. Các tệp khác cùng lượt vẫn tải tiếp. Nút này dùng khi người dùng nghi một hóa đơn bị dùng cho hai khoản chi và muốn dừng lại hỏi.
- 4b. Người dùng chọn "Dùng tệp đã có" nhưng tệp đó đang có liên kết chưa gỡ với chính bản ghi này: hiện "Tệp này đã được đính kèm. Hãy chọn tệp khác", không gắn lần thứ hai. Tệp chỉ còn liên kết đã gỡ với bản ghi này thì gắn lại được, liên kết cũ giữ ở mục "Tệp đã gỡ" (QT-17).
- 4c. Hai tệp trong cùng lượt có nội dung giống hệt: hệ thống chỉ tải lên tệp đứng trước và hiện, ví dụ, "Tệp IMG_0012.jpg và tệp IMG_0015.jpg có nội dung giống nhau. Hệ thống chỉ tải lên tệp IMG_0012.jpg" (QT-16 c).
- 5a. Không lưu được tệp vào kho tệp: hiện "Tải tệp không thành công. Hãy thử lại", không ghi thông tin tệp, không gắn.
- 6a. Sửa loại hồ sơ hoặc ghi chú của tệp đã gắn: người dùng bấm "Sửa" ở dòng tệp. Ô Loại hồ sơ và ô Ghi chú của dòng thành ô nhập, có nút "Lưu" và "Bỏ". Lưu xong hiện "Đã lưu thông tin tệp"; bấm "Bỏ" thì giữ nguyên. Chỉ làm được khi chứng từ còn sửa được (QT-18).

**Luồng hệ thống tự gắn bảng tính căn cứ**

1. Một phân hệ sinh bút toán không có chứng từ bên ngoài, và hệ thống lập **Phiếu kế toán** cho bút toán đó (QT-31). Ở Release 0, đây là FIN-13, lúc Tổng giám đốc xác nhận **đợt số dư đầu kỳ** mà Kế toán trưởng đã xác nhận trước đó (mục 4.9). Người ghi sổ là Kế toán trưởng đã gửi yêu cầu (QT-37.3).
2. Hệ thống lấy **bảng tính căn cứ** theo QT-31 c. Với số dư đầu kỳ: luôn có bảng do hệ thống xuất từ mọi dòng của đợt. Đợt có lượt nhập Excel Hoàn tất thì thêm tệp Excel của các lượt đó; không lấy tệp của lượt Thất bại.
3. Hệ thống lưu tệp vào kho tệp nếu tệp chưa có, rồi gắn tệp với bút toán với loại hồ sơ "Bảng tính căn cứ". Cột Phân hệ của dòng nhật ký là phân hệ gốc của bút toán (FIN-13), không phải FIN-21 (QT-11 a). Lần xác nhận lại gắn thêm bảng mới, nhãn "Đang dùng", "Đã thay" theo QT-31 f. Hệ thống tính hạn lưu trữ (QT-22) và ghi nhật ký cùng **mã truy vết** với **thao tác** sinh bút toán (QT-29). Người tải lên ghi là Hệ thống.
4. Bút toán được ghi sổ trong cùng thao tác. Nếu **loại chứng từ** Phiếu kế toán có bật bắt buộc **đính kèm tệp** gốc thì bảng tính căn cứ là tệp đáp ứng yêu cầu đó (QT-20). Người dùng không phải tải tệp nào lên.

- 2a (tự gắn). Không tạo hoặc không lưu được bảng tính căn cứ: thao tác sinh bút toán không được thực hiện, dữ liệu không đổi. Hệ thống hiện "Không tạo được bảng tính căn cứ cho Phiếu kế toán. Hãy thử lại".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Trưởng bộ phận QC (vai trò Người lập phiếu ở Mindra) không có ô Sửa trên FIN-03 FIN_Danh ba doi tac. | Mở đối tác DT00125. | Không có nút "Thêm tệp" (QT-30). QC kiểm thử dòng này cùng FIN-01 FIN_Quan tri va phan quyen. |
| 2 | Tệp HD-0001234.pdf đã tải lên. | Có yêu cầu sửa nội dung, vị trí lưu hay mã kiểm tra của tệp gửi tới hệ thống không qua màn hình. | Hệ thống từ chối, tệp giữ nguyên (QT-14). |
| 3 | Tệp HD-0001234.pdf đã gắn với BT-2027-00012 của Hoàn Long. | Kế toán trưởng tải tệp giống hệt vào một bút toán nháp của Mindra. | Không có cảnh báo tệp trùng, vì hệ thống chỉ so với tệp của cùng công ty và tệp dùng chung (QT-16). |
| 4 | Tệp HopDong-ThueVP-2024.pdf đã gắn với một bút toán của Hoàn Long. | Kế toán trưởng tải tệp giống hệt vào đối tác DT00125, chọn "Dùng tệp đã có". | Có cảnh báo trùng. Tệp được gắn vào DT00125 và chuyển thành tệp dùng chung. Nhật ký có dòng Sửa trên Tệp đính kèm, Pháp nhân từ Hoàn Long thành Dùng chung (QT-15, QT-16 a). |

**Bảng 4.5 Dữ liệu tệp đính kèm**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tệp | Tệp chọn từ máy người dùng. | Tệp bất kỳ, chọn được nhiều tệp một lần. | Có | HD-0001234.pdf |
| 2 | Loại hồ sơ | Tệp là loại giấy tờ nào trong bộ hồ sơ của bản ghi. Danh sách nạp sẵn ở Release 0, không ai sửa:<br>Hóa đơn; Hợp đồng; Phụ lục hợp đồng; Biên bản; Sao kê ngân hàng; Ủy nhiệm chi; Vé, biên lai.<br>Bảng kê; Bảng lương tổng hợp; Công văn; Giấy phép kinh doanh; Giấy tờ cá nhân; Khác. Ba loại "Bảng tính căn cứ", "Bản sao thay tệp hỏng", "Biên bản tệp hư hỏng" chỉ hệ thống gán (QT-31, QT-18 g). Từ Release 1 thêm loại theo hồ sơ bắt buộc của hạng mục chi phí (FIN-02 QT-41). | Chọn từ danh sách, tối đa 60 ký tự khi lưu. | Không | Hóa đơn |
| 3 | Ghi chú | Mô tả thêm về tệp. Chọn loại hồ sơ "Bảng lương tổng hợp" thì ô này hiện chữ xám: "Chỉ gắn bảng lương tổng hợp, không gắn bảng có lương từng người" (QT-21 c). | Chữ, không giới hạn | Không | Hóa đơn thuê văn phòng tháng 1 |
| 4 | Tên tệp | Hệ thống lấy theo tên tệp tải lên. | Chữ, tối đa 255 ký tự. | Có | HD-0001234.pdf |
| 5 | Loại tệp | Hệ thống tự nhận | Chữ, tối đa 100 ký tự. | Không | PDF |
| 6 | Dung lượng | Hệ thống tự ghi | Số byte khi lưu; hiện KB hoặc MB, dấu phẩy thập phân. | Không | 245 KB |
| 7 | Mã kiểm tra tệp | Hệ thống tự tính khi tải lên, không hiện trên màn hình, không sửa được (QT-14, QT-16). | Chuỗi đúng 64 ký tự. | Có | |
| 8 | Pháp nhân | Theo chứng từ; trống là **Dùng chung**, ví dụ tệp gắn đối tác (QT-15). | Chọn từ danh sách công ty. | Không | Hoàn Long |
| 9 | Hạn lưu trữ | Hệ thống tự tính; trống là **lưu trữ vĩnh viễn** (QT-22). | Ngày dd/mm/yyyy | Không | 31/12/2037 |
| 10 | Người tải lên, thời điểm tải lên. | Hệ thống tự ghi. Tệp do hệ thống tự gắn thì người tải lên là Hệ thống (QT-31). | Người dùng; ngày giờ dd/mm/yyyy hh:mm. | Có | Kế toán trưởng, 06/01/2027 08:12 |

Người dùng chỉ nhập các trường 1 đến 3. Các trường còn lại do hệ thống ghi. Với bảng tính căn cứ do hệ thống tự gắn, hệ thống ghi cả 10 trường, trong đó loại hồ sơ là "Bảng tính căn cứ".

**Biểu đồ hoạt động: Đính kèm tệp vào chứng từ hoặc đối tác**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Người dùng chọn tệp, loại hồ sơ, bấm Tải lên]
    B --> C{Trùng nội dung tệp đã có?}
    C -- Không --> D[Lưu tệp vào kho tệp, ghi thông tin tệp]
    C -- Có --> E{Người dùng chọn gì?}
    E -- Bỏ qua tệp này --> S[Không lưu, không gắn, không ghi nhật ký] --> Z
    E -- Vẫn tải lên --> D
    E -- Dùng tệp đã có --> F{Tệp đang gắn chưa gỡ với bản ghi này?}
    F -- Có --> G[Báo tệp đã được đính kèm] --> Z([Kết thúc])
    F -- Không --> H[Gắn tệp với bản ghi]
    D --> I{Lưu thành công?}
    I -- Không --> J[Báo tải tệp không thành công] --> Z
    I -- Có --> H
    H --> K[Tính hạn lưu trữ, ghi nhật ký] --> Z
```

