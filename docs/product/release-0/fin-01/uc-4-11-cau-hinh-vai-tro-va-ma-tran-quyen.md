# FIN-01 UC 4.11 Cấu hình vai trò và ma trận quyền

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây. Các đoạn sau chép từ repo `finny-tai-lieu-ba`, `docs/r0-fin-01.md` bản `5f69317` (2026-12-25, TASK-1358): bước 7 của luồng chính, sơ đồ luồng và luồng sửa vai trò, ngoại lệ S1a, S1b, Z1a, Bảng 4.11e; các đoạn khác còn theo bản cũ.

### 4.11 Cấu hình vai trò và ma trận quyền

**Chuẩn tham chiếu:** **ISO/IEC 27001**, **nguyên tắc ít quyền nhất**; **COSO**, **bất kiêm nhiệm** (mục 2.3, thủ tục 4).

**Giống MISA:** **phân quyền** là danh sách đánh dấu theo **vai trò**. Khác: Finny có **chín vai trò** cố định, không tạo vai trò mới, và có các **khóa cứng** ở Bảng 3.1a (QT-31).

**Khác MISA:** MISA tách quyền In, Finny gộp vào Xem (QT-29).

| Mục | Nội dung |
| --- | --- |
| Tên use case | Cấu hình vai trò và ma trận quyền. |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên tại Hoàn Long cần bật, tắt từng ô quyền của từng vai trò như một danh sách đánh dấu, để chỉnh phân quyền mà không phải sửa phần mềm. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | Người có **quyền** Xem trên FIN-01 FIN_Quan tri va phan quyen (xem). <br>**quản trị viên** tại Hoàn Long, quyền Sửa trên FIN-01 (sửa **ma trận quyền**, sửa tên và mô tả **vai trò**, QT-32). |
| Mô tả ngắn | Xem chín vai trò **nạp sẵn**, sửa tên và mô tả vai trò, bật, tắt từng ô quyền của vai trò trên từng **phân hệ**. |
| Điều kiện kích hoạt | Người có quyền Xem trên FIN-01 chọn menu "Quản trị", mục "Vai trò và quyền". |
| Điều kiện trước | Người thao tác đã đăng nhập, **pháp nhân đang làm việc** **đang hoạt động**. <br>Người sửa giữ vai trò Quản trị tại Hoàn Long. |
| Quy tắc áp dụng | QT-03b, QT-24, QT-26, QT-29 đến QT-34, QT-31.6, QT-39, QT-40, QT-41, QT-46. |
| Kết quả | Ma trận quyền mới có hiệu lực cho mọi **pháp nhân** từ thao tác kế tiếp của người bị ảnh hưởng (QT-33). |
| Kết quả khi không thành công | Ma trận quyền và vai trò giữ nguyên. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Màn hình Vai trò và quyền với ma trận quyền của vai trò Tổng giám đốc**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span>Người dùng</span><span>Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span class="on">Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Vai trò và quyền</h4>
        <small>Ma trận quyền của vai trò Tổng giám đốc <b class="wf-n">2</b></small>
        <span class="wf-actions"><button class="wf-b primary">Lưu</button> <b class="wf-n">5</b></span>
      </div>
      <div class="wf-cols">
      <div class="wf-nav">
        <b>Vai trò</b> <b class="wf-n">1</b>
        <span>Người lập phiếu<br><small>Người lập phiếu đề nghị thu, chi · <b>2 người đang giữ ở Hoàn Long</b></small></span>
        <span>Kế toán<br><small>Người làm kế toán · <b>1 người đang giữ ở Hoàn Long</b></small></span>
        <span>Kế toán trưởng<br><small>Người đứng đầu bộ phận kế toán · <b>1 người đang giữ ở Hoàn Long</b></small></span>
        <span>Quản lý<br><small>Quản lý cấp phòng ban · <b>2 người đang giữ ở Hoàn Long</b></small></span>
        <span class="on">Tổng giám đốc <button class="wf-b">Sửa</button><br><small>Người điều hành pháp nhân · <b>1 người đang giữ ở Hoàn Long</b></small></span>
        <span>Quản trị<br><small>Người quản lý tài khoản người dùng và phân quyền · <b>1 người đang giữ ở Hoàn Long</b></small></span>
        <span>Xem báo cáo<br><small>Người chỉ xem số liệu · 0 người đang giữ ở Hoàn Long</small></span>
        <span>Thủ quỹ<br><small>Người giữ quỹ tiền mặt · 0 người đang giữ ở Hoàn Long</small></span>
        <span>Nhân sự<br><small>Người lo hồ sơ nhân viên · <b>1 người đang giữ ở Hoàn Long</b></small></span>
      </div>
      <div>
      <table class="wf-t">
        <thead>
          <tr><th>Phân hệ</th><th>Xem</th><th>Duyệt</th><th>Ghi sổ</th><th>Bỏ ghi sổ</th><th>Mở lại</th><th>Xuất dữ liệu</th></tr>
        </thead>
        <tbody>
          <tr><td>FIN-01 FIN_Quan tri va phan quyen</td><td>☑ <small>luôn bật</small> <b class="wf-n">4e</b></td><td></td><td></td><td></td><td></td><td></td></tr>
          <tr><td>FIN-01-HR Nhân viên, phòng ban</td><td>☑</td><td></td><td></td><td></td><td></td><td></td></tr>
          <tr><td>FIN-02 FIN_Danh muc ke toan</td><td>☑</td><td></td><td></td><td></td><td>☑</td><td>☐</td></tr>
          <tr><td>FIN-13 FIN_But toan va so cai</td><td>☑ <small>luôn bật</small></td><td></td><td>☐ <small>luôn tắt</small> <b class="wf-n">4c</b></td><td>☐ <small>luôn tắt</small></td><td>☐</td><td></td></tr>
          <tr><td>FIN-21 FIN_Nhat ky va kiem toan</td><td>☑ <small>luôn bật</small></td><td></td><td></td><td></td><td></td><td>☑ <small>đã đổi</small> <b class="wf-n">4</b></td></tr>
        </tbody>
      </table>
      <div class="wf-more">… và 7 cột hành động khác: Tạo, Sửa, Xóa, Khóa kỳ, Đổi chính sách, Xác nhận chênh lệch, Xem lương cá nhân; và 3 hàng phân hệ khác: FIN-03, FIN-04, FIN-07</div>
      <p><small>☑ bật · ☐ tắt · ô trống: ô xám, cặp phân hệ và hành động không áp dụng · luôn tắt, luôn bật: ô khóa cứng, không bấm được</small> <b class="wf-n">3</b></p>
      <div class="wf-msg info">Chỉ vai trò Kế toán, Kế toán trưởng được ghi sổ, bỏ ghi sổ, khóa kỳ</div>
      </div>
      </div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: sau bước 4, quản trị viên tại Hoàn Long, vừa bật ô Xuất dữ liệu ở hàng FIN-21 của vai trò Tổng giám đốc, chưa bấm Lưu; ô trống là ô xám, ví dụ cột Duyệt không có ô ở hàng nào trong Release 0; dòng thông báo hiện khi rê chuột vào ô Ghi sổ luôn tắt. Số người đang giữ đếm tại pháp nhân đang làm việc, Hoàn Long, theo dữ liệu nạp sẵn QT-47.4. Menu Quản trị giữ ở cột trái như mọi màn hình quản trị; danh sách chín vai trò là cột thứ hai, ma trận quyền là cột thứ ba. Chữ đậm "1 người đang giữ ở Hoàn Long" là đường dẫn sang Rà soát quyền đã lọc sẵn vai trò đó (bước 1).</p>
```

**Luồng chính (ma trận quyền)**

1. Hệ thống hiện chín vai trò ở cột thứ hai, cạnh menu Quản trị. Mỗi vai trò có tên, mô tả, số người đang giữ vai trò đó tại **pháp nhân đang làm việc**, không đếm tài khoản Đã khóa. Số người đang giữ là đường dẫn; bấm vào thì mở Rà soát quyền đã lọc sẵn vai trò đó và pháp nhân đang làm việc (4.12, bước 2). Việc gán vẫn làm ở 4.9.
2. Người xem chọn một vai trò. Hệ thống hiện ma trận quyền của vai trò đó: mỗi hàng là một phân hệ (FIN-01 có hai hàng FIN-01 và FIN-01-HR), mỗi cột là một trong mười ba **hành động**.
3. Ô có trên hàng theo Bảng 4.11d hiện dạng ô đánh dấu; ô không có hiện màu xám (QT-29). Rê chuột vào bất kỳ ô nào thì hệ thống hiện nghĩa của ô ở hàng đó, vì cùng một cột có nghĩa khác nhau ở từng hàng: hàng FIN-01, FIN-01-HR theo Bảng 3.1 (ví dụ ô Xóa ở hàng FIN-01 là khóa, mở **khóa tài khoản**). Bốn cột **Mở lại**, **Đổi chính sách**, **Xác nhận chênh lệch**, **Xem lương cá nhân** theo Bảng 4.11b. Hàng FIN-21 FIN_Nhat ky va kiem toan theo ghi chú 2 của Bảng 4.11c (ô Xóa là hủy tệp đã quá hạn lưu trữ). Hàng khác theo phân hệ đó. Ô **khóa cứng** (Bảng 3.1a) hiện kèm chữ "luôn tắt" hoặc "luôn bật", không bấm được.
4. Quản trị viên tại Hoàn Long bật, tắt các ô; ô Xem tự bật theo QT-30. Ô đã đổi được tô nền để dễ soát.
5. Quản trị viên bấm "Lưu". Hệ thống hiện tóm tắt các ô sẽ bật, sẽ tắt và số người dùng bị ảnh hưởng, hỏi xác nhận và nhập lại mật khẩu (QT-03b). Số người bị ảnh hưởng đếm **người dùng** đang hoạt động giữ vai trò đó ở mọi pháp nhân, không đếm tài khoản Đã khóa.
6. Hệ thống lưu, ghi **nhật ký truy cập** từng ô đã đổi, hiện "Đã cập nhật quyền của vai trò Kế toán: bật 3, tắt 3". Lần lưu thuộc một dòng của Bảng 3.3a thì **Tổng giám đốc** của mọi pháp nhân nhận ngay **thông báo kiểm soát** (QT-40 d). Ví dụ: bật ô ở hàng FIN-02 FIN_Danh muc ke toan, FIN-03 FIN_Danh ba doi tac, FIN-13 FIN_But toan va so cai, FIN-21, FIN-07 FIN_Luong; từ Release 1 thêm bật hoặc tắt mọi ô ở hàng FIN-10.
7. Người có quyền Xem bấm "Lịch sử thay đổi" cạnh nút "Sửa" của một vai trò. Nút này cho xem các lần sửa tên, mô tả và ma trận quyền của vai trò đó (QT-34, Bảng 3.8). Hệ thống mở hộp Lịch sử thay đổi của vai trò đang xem, có nút "Đóng"; bấm "Đóng" thì về màn hình vai trò, giữ nguyên ô đang chọn.

**Sơ đồ luồng: Sửa tên, mô tả vai trò**

```mermaid
flowchart TD
S([Quản trị viên tại Hoàn Long bấm Sửa ở một vai trò]) --> A["Đổi tên hiển thị hoặc mô tả, bấm Lưu<br/>QT-24"]:::h
A --> B{"Bỏ trống tên?"}
B -->|Có| X1["Không lưu.<br/>Ngoại lệ S1a"]:::x
B -->|Không| C{"Tên trùng vai trò khác hoặc tên<br/>mục menu của Finny, không phân biệt hoa thường?"}
C -->|Có| X2["Không lưu.<br/>Ngoại lệ S1b"]:::x
C -->|Không| D["Lưu, báo đã lưu"]:::s
D --> F{"Đổi tên?"}
F -->|Có| F1["Báo ngay Tổng giám đốc mọi pháp nhân,<br/>kèm tên gốc<br/>QT-24, QT-46.1"]:::t --> E1([Kết thúc]):::e
F -->|Không| E2([Kết thúc]):::e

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

**Luồng sửa vai trò**

1. Quản trị viên tại Hoàn Long bấm "Sửa" ở một vai trò, đổi tên hiển thị hoặc mô tả, bấm "Lưu". Hệ thống kiểm tra các bước S1a, S1b, lưu và hiện câu ở Bảng 3.6. Đổi tên thì Tổng giám đốc của mọi pháp nhân nhận ngay thông báo kiểm soát, kèm tên gốc (QT-24, Bảng 3.3a).
2. Màn hình không có nút thêm, xóa hay tắt vai trò (QT-24).

**Luồng ngoại lệ**

Số 1a đến 5a theo bước của luồng chính; số bắt đầu bằng S theo luồng sửa vai trò.

1. 1a. Người thao tác không phải quản trị viên tại Hoàn Long: chỉ xem, không có nút "Lưu", "Sửa" (QT-32).
2. 4a. Tắt ô Xem khi cùng hàng còn hành động khác đang bật: hiện "Phân hệ này còn quyền khác đang bật. Hãy tắt các quyền đó trước khi tắt quyền Xem", ô Xem giữ nguyên (QT-30).
3. 4b. Ô khóa cứng ở Bảng 3.1a, dòng 1 (QT-31.1): rê chuột hiện "Vai trò Quản trị không xem, không sửa số liệu kế toán".
4. 4c. Ô khóa cứng ở Bảng 3.1a, dòng 2 (QT-31.2): rê chuột hiện "Chỉ vai trò Kế toán, Kế toán trưởng được ghi sổ, bỏ ghi sổ, khóa kỳ".
5. 4d. Ô khóa cứng ở Bảng 3.1a, dòng 4 (QT-31.3): rê chuột hiện "Chỉ vai trò Quản trị quản lý người dùng, vai trò và pháp nhân".
6. 4e. Ô khóa cứng ở Bảng 3.1a, dòng 5 (QT-31.4): rê chuột hiện "Quản trị viên luôn cần quyền này để vào màn hình quản trị" ở ô của vai trò Quản trị, và "Tổng giám đốc luôn xem được rà soát quyền, sổ kế toán và nhật ký" ở ô Xem của vai trò Tổng giám đốc.
7. 4f. Quản trị viên bật thêm ô ở hàng của phân hệ chứa số liệu kế toán (QT-31.5 b, từ Release 1 gồm cả FIN-10), hoặc ô Tạo, Sửa, Xóa ở hàng FIN-03, cho một vai trò mình đang giữ: hiện "Bạn đang giữ vai trò này nên không bật thêm được quyền ở phân hệ có số liệu kế toán hoặc tài khoản ngân hàng của đối tác. Hãy nhờ quản trị viên khác, hoặc gỡ vai trò này của chính bạn trước (4.9)", ô giữ nguyên (QT-40).
8. 4g. Ô khóa cứng ở Bảng 3.1a, dòng 7 (QT-31.6): ô Tạo, Sửa, Xóa ở hàng FIN-01-HR của vai trò Quản trị. Rê chuột hiện "Quản trị viên không ghi phòng ban, hồ sơ nhân viên".
9. 5a. Rời màn hình khi chưa lưu: hệ thống hỏi "Thay đổi chưa lưu sẽ mất. Vẫn rời đi?".
10. S1a. Bỏ trống tên vai trò: hiện "Chưa nhập Tên vai trò. Hãy nhập tên vai trò" (MSG-CHUNG-14), không lưu. Khoảng trắng đầu và cuối tự cắt; tên chỉ có khoảng trắng coi như trống (mục 6, dòng 22).
11. S1b. Tên vai trò trùng tên một vai trò khác, không phân biệt hoa thường: hiện "Tên vai trò đã được dùng cho vai trò Kế toán. Hãy chọn tên khác", không lưu. Tên vai trò cũng không được trùng tên một mục menu của Finny: hiện "Tên này trùng tên màn hình Nhân viên. Hãy chọn tên khác", không lưu.
12. Z1a. Lưu vai trò bị lỗi giữa chừng: hoàn lại hết, hiện "Lưu vai trò không thành công, dữ liệu chưa thay đổi. Hãy thử lại" (MSG-CHUNG-36). Tên, mô tả, các ô quyền của vai trò, phiên đăng nhập và tin đều không đổi; màn hình giữ nguyên các ô đã sửa.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giả định trưởng bộ phận kinh doanh giữ vai trò Quản trị chỉ tại Mindra | Mở "Vai trò và quyền" | Chỉ xem được, không có nút "Lưu", "Sửa".<br>Ma trận quyền là dữ liệu dùng chung, chỉ quản trị viên tại Hoàn Long sửa (QT-32) |
| 2 | Giả định một người gửi thẳng yêu cầu bật ô Ghi sổ ở hàng FIN-13 cho vai trò Tổng giám đốc, không qua màn hình | Hệ thống nhận yêu cầu | Hệ thống chặn, không lưu (QT-31.2, Bảng 3.1a).<br>Nhật ký truy cập có một dòng Bị từ chối (QT-34) |
| 3 | Chọn vai trò Kế toán | Bật ô Mở lại ở hàng FIN-13, hoặc ô Đổi chính sách ở hàng FIN-02, rồi lưu | Lưu được, vì hai ô này không phải ô khóa cứng (QT-40) |
| 4 | Dữ liệu nạp sẵn: chỉ Kế toán trưởng giữ vai trò Kế toán, ở cả Hoàn Long và Mindra | Quản trị viên đổi một ô của vai trò Kế toán, bấm "Lưu" | Tóm tắt ghi 1 người bị ảnh hưởng.<br>Mỗi người chỉ đếm một lần, dù giữ vai trò ở hai công ty |
| 5 | Chọn vai trò Kế toán | Bật ô Tạo, Sửa ở hàng FIN-04, tắt ô Xem ở hàng FIN-21, lưu, xác nhận, nhập lại mật khẩu | Hiện "Đã cập nhật quyền của vai trò Kế toán: bật 2, tắt 1".<br>Không ai nhận tin ngay, vì ở hàng FIN-21 chỉ có tắt.<br>Lần lưu vào báo cáo cuối tháng của mọi công ty (QT-40) |
| 6 | Dữ liệu nạp sẵn: quản trị viên giữ vai trò Quản lý ở Mindra | Bật một ô ở hàng FIN-01-HR cho vai trò Quản lý, hoặc tắt ô Xem ở hàng FIN-02 của vai trò này, rồi lưu | Lưu được.<br>Bước 4f chỉ chặn việc bật thêm ô ở phân hệ có số liệu kế toán và ô Tạo, Sửa, Xóa ở hàng FIN-03 (QT-40) |

**Bảng 4.11e Dữ liệu sửa của vai trò**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Tên vai trò | Tên hiển thị. <br>Không trùng tên vai trò khác, tên mục menu của Finny, không phân biệt hoa thường (4.11, bước S1b). | Chữ, tối đa 100 ký tự | Có | Kế toán |
| 2 | Mô tả | Hiện dưới tên vai trò ở danh sách bên trái. | Chữ, tối đa 500 ký tự | Không | Người làm kế toán |

**Bảng 4.11 Quyền nạp sẵn theo vai trò**

| STT | Vai trò | Dành cho | Quyền nạp sẵn | Ghi chú |
| ---: | --- | --- | --- | --- |
| 1 | Người lập **phiếu** | Người lập phiếu đề nghị thu, chi | Lập phiếu của mình. <br>Xem danh mục kế toán, danh bạ đối tác. | Dùng từ Release 1. Không tạo đối tác: chỉ kế toán tạo đối tác mới. <br>Người lập phiếu không thấy đối tác cần dùng thì nhờ kế toán tạo. |
| 2 | Kế toán | Người làm kế toán | Lập, sửa, **ghi sổ**, **bỏ ghi sổ**, **khóa kỳ**. <br>Danh mục kế toán, đối tác. <br>Xem lương cá nhân. <br>Xem **phòng ban** và hồ sơ **nhân viên**. | Ô Mở lại, Đổi chính sách, Xác nhận chênh lệch tắt. |
| 3 | **Kế toán trưởng** | Người đứng đầu bộ phận kế toán | Mọi quyền của Kế toán, thêm Mở lại, Đổi chính sách, Xác nhận chênh lệch. <br>Lưu trữ, hủy tệp đã qua hạn lưu trữ, xuất nhật ký truy cập (FIN-21). | Giữ cùng vai trò Kế toán được (QT-27). Duyệt **đề nghị đổi tài khoản nhận lương** theo vai trò, không theo ô (Bảng 3.2). |
| 4 | Quản lý | Quản lý cấp **phòng ban** | Xem danh mục kế toán, danh bạ đối tác. <br>Từ Release 1 duyệt phiếu của phòng theo QT-26.1. | Release 0 không có ô ở FIN-13 (QT-26). Không thuộc cặp bị cấm (QT-27). <br>Đi với Quản trị theo QT-45.1. <br>Người giữ cả Quản trị không dùng được ô nào ở phân hệ chứa số liệu kế toán, chỉ còn duyệt phiếu của phòng mình (QT-31.5). |
| 5 | **Tổng giám đốc** | Người điều hành pháp nhân | Xem mọi báo cáo. <br>**mở lại kỳ**. <br>Xem lương cá nhân. <br>Xem **người dùng**, pháp nhân, phòng ban, **hồ sơ nhân viên**. <br>Xác nhận các việc chờ Tổng giám đốc theo vai trò (FIN-21). | Ô Ghi sổ, Bỏ ghi sổ, Khóa kỳ luôn tắt (QT-31.2). <br>Ô Xem ở FIN-01, FIN-13, FIN-21 luôn bật (QT-31.4). |
| 6 | Quản trị | Người quản lý **tài khoản người dùng** và **phân quyền**. | Người dùng, vai trò, ma trận quyền, pháp nhân (FIN-01). <br>Kết nối (FIN-04 FIN_Ket noi he thong). <br>Chỉ xem phòng ban, hồ sơ nhân viên. <br>Từ Release 1 xem, sửa luồng duyệt, chờ Tổng giám đốc xác nhận (QT-31.1). | Ô khóa cứng theo QT-31.1, QT-31.3, QT-31.4. <br>Khóa theo người QT-31.5, QT-31.6. <br>Chỉ giữ thêm vai trò theo QT-45.1. |
| 7 | Xem báo cáo | Người chỉ xem số liệu | Xem báo cáo của cả pháp nhân (QT-26). | Chọn phòng ban được xem để sang bản sau (4.10). |
| 8 | **Thủ quỹ** | **Người giữ quỹ** tiền mặt | Release 0: không có ô nào. <br>Từ Release 1: thu chi tiền mặt, kiểm quỹ (FIN-10 FIN_Ngan quy va nguon tien). | Dùng từ Release 1. <br>Không bắt buộc có người giữ (QT-37). |
| 9 | **Nhân sự** | Người lo hồ sơ nhân viên | Xem, Tạo, Sửa, Xóa ở hàng FIN-01-HR. <br>Xem, Tạo, Sửa, Xóa, Xem lương cá nhân ở hàng FIN-07 FIN_Luong (Release 3). | Không có quyền ở phân hệ kế toán, trừ FIN-07 (chấm công, lập bảng lương). Việc theo vai trò ở QT-23, QT-44. |

**Bảng 4.11b Ô quyền của bốn hành động Mở lại, Đổi chính sách, Xác nhận chênh lệch, Xem lương cá nhân**

| STT | Hành động | Phân hệ có ô | Nghĩa của ô (hiện khi rê chuột) | Vai trò nạp sẵn bật | Quy tắc |
| ---: | --- | --- | --- | --- | --- |
| 1 | Mở lại | FIN-02 | **Mở lại kỳ** đã khóa | Kế toán trưởng, Tổng giám đốc | QT-39 |
| 2 | Mở lại | FIN-13 | **Mở lại đợt số dư đầu kỳ** | Kế toán trưởng | QT-39 |
| 3 | Đổi chính sách | FIN-02 | Đổi lựa chọn chính sách kế toán, **lựa chọn kiểm soát nội bộ**, tham số kiểm soát, mức kiểm soát lập tay. | Kế toán trưởng | QT-41 |
| 4 | Xác nhận chênh lệch | FIN-13 | Xác nhận đã xử lý chênh lệch **đối soát** **số dư**. <br>Tính lại số dư từ sổ. | Kế toán trưởng | QT-41 |
| 5 | Xem lương cá nhân | FIN-07 (Release 3) | Xem dữ liệu lương của từng người | Kế toán, Kế toán trưởng, Tổng giám đốc, Nhân sự. | QT-41 |

**Bảng 4.11c Ô quyền nạp sẵn theo từng vai trò và phân hệ**

Mỗi ô của bảng liệt kê các hành động được bật sẵn. Dấu "–" nghĩa là không bật ô nào. Các phân hệ Release 1 trở đi (trừ FIN-07) được nạp khi phát hành.

| STT | Vai trò | FIN-01 | FIN-01-HR Nhân viên, phòng ban | FIN-02 | FIN-03 | FIN-04 | FIN-13 | FIN-21 | FIN-07 FIN_Luong (Release 3) |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Người lập phiếu | – | – | Xem | Xem | – | – | – | – |
| 2 | Kế toán | – | Xem | Xem, Tạo, Sửa, Xóa, Khóa kỳ, Xuất dữ liệu. | Xem, Tạo, Sửa, Xóa, Xuất dữ liệu | Xem | Xem, Tạo, Sửa, Xóa, Ghi sổ, Bỏ ghi sổ. | Xem | Xem, Xem lương cá nhân |
| 3 | Kế toán trưởng | – | Xem | Như Kế toán, thêm Mở lại, Đổi chính sách. | Như Kế toán | Xem | Như Kế toán, thêm Mở lại, Xác nhận chênh lệch. | Xem, Sửa, Xóa, Xuất dữ liệu | Xem, Xem lương cá nhân |
| 4 | Quản lý | – | – | Xem | Xem | – | – | – | – |
| 5 | Tổng giám đốc | Xem | Xem | Xem, Mở lại | Xem | Xem | Xem | Xem | Xem, Xem lương cá nhân |
| 6 | Quản trị | Xem, Tạo, Sửa, Xóa | Xem | – | – | Xem, Tạo, Sửa, Xóa | – | – | – |
| 7 | Xem báo cáo | – | – | Xem | Xem | – | Xem (cả pháp nhân) | – | – |
| 8 | Thủ quỹ | – | – | – | – | – | – | – | – |
| 9 | Nhân sự | – | Xem, Tạo, Sửa, Xóa | – | – | – | – | – | Xem, Tạo, Sửa, Xóa, Xem lương cá nhân |

Ghi chú:

1. Release 0 không có ô Duyệt nào; việc xác nhận của Tổng giám đốc kiểm tra theo vai trò, ở phân hệ đó (QT-29).
2. Hàng FIN-21: ba ô Sửa, Xóa, Xuất dữ liệu của Kế toán trưởng dùng để lưu trữ, hủy tệp đã qua hạn lưu trữ, xuất nhật ký truy cập, theo FIN-21. Không ô nào cho sửa, xóa dòng nhật ký (QT-34); tệp xuất nhật ký che các trường ở QT-21a.
3. Hàng FIN-02: ô Xuất dữ liệu dùng cho "Xuất Sổ Nhật ký chung sang MISA" (FIN-02 QT-89) và nút Xuất ra Excel của Hệ thống tài khoản (FIN-02 4.1). Kế toán trưởng có ô này vì có mọi ô của Kế toán (QT-29).
4. Quản trị viên xem nhật ký của người dùng, vai trò, ma trận quyền, pháp nhân và kết nối ngay trên màn hình FIN-01, FIN-04, không qua ô ở hàng FIN-21 (QT-34). Có ô Xem ở hàng FIN-01-HR thì quản trị viên xem thêm lịch sử của phòng ban, hồ sơ nhân viên, với số đã che (QT-21a).
5. Hàng FIN-01-HR: ô Tạo, Sửa, Xóa của vai trò Quản trị luôn tắt, và người giữ vai trò Quản trị không dùng được các ô này dù vai trò khác của mình có (QT-31.6). Ghi hồ sơ nhân viên còn cần vai trò Nhân sự (QT-23.1).
6. Quản lý có ô Xem ở FIN-02, nhưng quản trị viên giữ thêm Quản lý vẫn không dùng được ô này (QT-31.5). Ô chọn danh mục FIN-02 trên chứng từ của phân hệ khác không xét ô này, mà xét quyền lập chứng từ ở phân hệ đó (FIN-02 QT-63 g). Vì vậy quản trị viên vẫn chọn được hạng mục chi phí khi lập phiếu theo QT-31.5a. Ô Tạo, Sửa, Xóa ở hàng FIN-03 cũng vậy, dù sau này bật cho vai trò Quản lý.
7. Hàng FIN-03: ô Xuất dữ liệu dùng cho nút "Xuất ra Excel" ở màn hình danh bạ, xuất danh bạ theo mẫu nhập danh mục của MISA (FIN-03 QT-36). Kế toán trưởng có ô này vì có mọi ô của Kế toán.

**Bảng 4.11d Ô quyền có trên từng hàng của ma trận quyền**

Bảng này là danh sách đầy đủ của QT-29. Ô không có trong bảng hiện màu xám trên màn hình. Mọi ô ở hàng của phân hệ chứa số liệu kế toán theo QT-31.5 b, và ô Tạo, Sửa, Xóa ở hàng FIN-03, dù bật vẫn không dùng được với người giữ vai trò Quản trị (QT-31.5). Ở Release 0 các hàng đó là FIN-02, FIN-13, FIN-21 và FIN-07; từ Release 1 thêm FIN-10 và các phân hệ có số tiền.

| STT | Hàng | Ô có trên hàng |
| ---: | --- | --- |
| 1 | FIN-01 | Xem, Tạo, Sửa, Xóa |
| 2 | FIN-01-HR Nhân viên, phòng ban | Xem, Tạo, Sửa, Xóa |
| 3 | FIN-02 | Xem, Tạo, Sửa, Xóa, Khóa kỳ, Mở lại, Đổi chính sách, Xuất dữ liệu. |
| 4 | FIN-03 | Xem, Tạo, Sửa, Xóa, Xuất dữ liệu |
| 5 | FIN-04 | Xem, Tạo, Sửa, Xóa |
| 6 | FIN-13 **Bút toán** và sổ cái | Xem, Tạo, Sửa, Xóa, Ghi sổ, Bỏ ghi sổ, Mở lại, Xác nhận chênh lệch. |
| 7 | FIN-21 | Xem, Tạo, Sửa, Xóa, Xuất dữ liệu |
| 8 | FIN-07 FIN_Luong (Release 3) | Xem, Tạo, Sửa, Xóa, Xuất dữ liệu, Xem lương cá nhân. |

Các phân hệ Release 1 trở đi có ô Xem, Tạo, Sửa, Xóa. Ô Xuất dữ liệu nếu phân hệ có màn hình xuất tệp. Ô Duyệt nếu phân hệ có **bước duyệt**. Các ô này nạp khi phân hệ phát hành.

