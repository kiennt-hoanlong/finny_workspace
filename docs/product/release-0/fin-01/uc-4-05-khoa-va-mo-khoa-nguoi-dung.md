# FIN-01 UC 4.5 Khóa và mở khóa người dùng

> Chép từ đặc tả FIN-01 v2.39 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-10. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây. Ngày 2026-12-25 (TASK-1360) cập nhật riêng phần mở khóa tài khoản bị khóa khẩn theo `docs/r0-fin-01.md` của repo `finny-tai-lieu-ba` (commit `5f69317`): bước 3 của luồng khóa khẩn, ngoại lệ M1b và dòng 5 của bảng kiểm thêm. Các phần khác chưa đồng bộ với bản BA đó. Bước 7 của luồng chính (khóa) chép từ repo `finny-tai-lieu-ba`, `docs/r0-fin-01.md` bản `5f69317` (2026-12-25, TASK-1358); các đoạn khác còn theo v2.39.

### 4.5 Khóa và mở khóa người dùng

**Chuẩn tham chiếu:** **ISO/IEC 27001**, kiểm soát truy cập: thu hồi **quyền** ngay khi không còn cần (mục 2.3, thủ tục 2).

**Khác MISA:** **MISA** có cả Ngừng kích hoạt và Xóa **người dùng**. Finny chỉ khóa, không xóa, vì người dùng đứng tên trên chứng từ và nhật ký (QT-09). Finny còn tự **khóa tài khoản** khi **nhân viên** nghỉ việc (QT-43) và gửi email báo chủ tài khoản.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Khóa và mở khóa người dùng |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên cần khóa, mở khóa tài khoản và gỡ khóa tạm, để người không còn được phép thì không vào được, mà dữ liệu cũ vẫn giữ họ tên. Tổng giám đốc cần **khóa khẩn** tài khoản quản trị viên khi nghi bị chiếm. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | **Quản trị viên**: quyền Xóa trên FIN-01 FIN_Quan tri va phan quyen (QT-31, QT-33). <br>Người giữ **vai trò** **Tổng giám đốc** **đang hoạt động** ở bất kỳ **pháp nhân** nào (**khóa khẩn** quản trị viên, không cần ô quyền, QT-10a). <br>Hệ thống (tự khóa khi nghỉ việc, QT-43). |
| Mô tả ngắn | Khi cần chặn một người vào Finny, ví dụ nghi lộ mật khẩu hay kiểm toán viên đã xong việc (QT-02), quản trị viên **khóa tài khoản** thay cho xóa. Khi cần thì mở khóa lại hoặc gỡ **khóa tạm**. Việc khóa khi nhân viên nghỉ việc do hệ thống tự làm (QT-43). Tổng giám đốc khóa khẩn được tài khoản của quản trị viên (QT-10a). |
| Điều kiện kích hoạt | Quản trị viên, hoặc Tổng giám đốc khi khóa khẩn, mở trang chi tiết một **người dùng**. |
| Điều kiện trước | Người thao tác đã đăng nhập, đang làm việc ở một **pháp nhân** đang hoạt động, có quyền Xem trên FIN-01 ở đó. Khóa, mở khóa, gỡ khóa tạm cần giữ **vai trò** Quản trị ở đó (QT-31.3). <br>Tài khoản cần khóa không phải của chính mình. Khóa khẩn chỉ cần giữ vai trò Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào. Luồng khóa khẩn không cần quyền Xem trên FIN-01 (QT-10a). |
| Quy tắc áp dụng | QT-02, QT-03b, QT-04, QT-05, QT-07, QT-09, QT-10, QT-10a, QT-11, QT-23.4, QT-33, QT-34, QT-43, QT-46, QT-48. |
| Kết quả | Tài khoản Đã khóa, không còn phiên nào đang mở. <br>Hoặc trở lại Đang hoạt động. |
| Kết quả khi không thành công | Tài khoản giữ nguyên trạng thái, các phiên giữ nguyên. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Trang chi tiết người dùng và hộp thoại xác nhận khóa tài khoản**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span class="on">Người dùng</span><span>Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Trưởng bộ phận QC</h4>
        <small><span class="wf-chip on">Đang hoạt động</span> qc@mindra.vn</small>
        <span class="wf-actions">
          <button class="wf-b">Sửa</button>
          <button class="wf-b">Cấp mật khẩu tạm</button>
          <button class="wf-b">Kết thúc tất cả phiên</button>
          <button class="wf-b danger">Khóa tài khoản</button> <b class="wf-n">1</b>
        </span>
      </div>
      <p><small>Tài khoản không xóa được. Hãy khóa tài khoản nếu không dùng nữa</small> <b class="wf-n">1b</b></p>
      <div class="wf-kv">
        <div><span>Số điện thoại</span><b>0912 345 678</b></div>
        <div><span>Pháp nhân mặc định</span><b>Mindra</b></div>
        <div><span>Phòng ban tại Mindra</span><b>Bộ phận QC</b></div>
      </div>
      <h5 class="wf-sec">Vai trò theo pháp nhân <b class="wf-n">6</b></h5>
      <div class="wf-card">
        <h5>Mindra</h5>
        <table class="wf-t">
          <thead>
            <tr><th>Vai trò</th><th>Ghi chú</th><th>Người gán</th><th>Ngày gán</th><th></th></tr>
          </thead>
          <tbody>
            <tr><td>Người lập phiếu</td><td></td><td>Quản trị viên</td><td>05/01/2027</td><td><button class="wf-b">Gỡ</button></td></tr>
            <tr><td>Quản lý</td><td></td><td>Quản trị viên</td><td>05/01/2027</td><td><button class="wf-b">Gỡ</button></td></tr>
          </tbody>
        </table>
        <button class="wf-b primary">Gán vai trò</button>
      </div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Khóa tài khoản <b class="wf-n">3</b></h5>
  <p>Khóa tài khoản Trưởng bộ phận QC? 2 phiên đang mở sẽ bị kết thúc. Chủ tài khoản sẽ nhận email báo việc khóa.</p>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b danger">Khóa</button> <b class="wf-n">4</b></div>
</div>
<p class="wf-cap">Trạng thái: sau bước 3, ngày 15/01/2027, quản trị viên khóa bằng tay vì nghi lộ mật khẩu; trưởng bộ phận QC đang có 2 phiên mở; vai trò giữ nguyên sau khi khóa theo QT-10. Đây cùng là trang chi tiết người dùng ở 4.9: nhãn trạng thái cạnh tiêu đề, nút Gỡ và Gán vai trò chỉ hiện khi người xem có quyền. Nút trên tiêu đề đổi theo trạng thái, xem Bảng 3.7: Tạm khóa có thêm Gỡ khóa tạm; Đã khóa có Mở khóa, không có Khóa tài khoản và Cấp mật khẩu tạm. Tổng giám đốc xem trang của quản trị viên thì có thêm Khóa khẩn. Dòng chữ xám thay cho nút Xóa người dùng (bước 1b).</p>
```

**Luồng chính (khóa)**

1. Quản trị viên bấm "Khóa tài khoản".
2. Hệ thống kiểm tra QT-11.
3. Hệ thống hiện hộp thoại xác nhận, nêu số phiên đang mở sẽ bị kết thúc. Từ Release 1, hộp thoại nêu thêm số bước duyệt đang chờ người này (QT-10). Từ Release 4, người này còn lịch gửi báo cáo Đang chạy thì hộp thoại nêu thêm "Người này đang có 2 lịch gửi báo cáo. Các lịch sẽ dừng hẳn và không bật lại được" (FIN-18 QT-46.2 e).
4. Quản trị viên bấm "Khóa".
5. Hệ thống kiểm tra lại QT-11 ngay lúc ghi (bước 2a, 2b), khóa tài khoản theo QT-10, xóa khóa tạm và số lần sai (QT-05), ghi **nhật ký truy cập**, hiện "Đã khóa tài khoản Trưởng bộ phận QC, kết thúc 2 phiên đăng nhập". Tài khoản đang Tạm khóa thì khóa bằng tay vẫn làm được và khóa tạm bị xóa (Bảng 3.7). Người bị khóa đang giữ một trong bảy vai trò ở danh sách **Gửi ngay** thì Tổng giám đốc nhận ngay **thông báo kiểm soát**. Đang giữ vai trò Tổng giám đốc thì Tổng giám đốc kia nhận (QT-04, Bảng 3.3a).
6. Trang chi tiết vẫn hiện **vai trò** và hồ sơ **nhân viên** của người bị khóa (QT-10).
7. Người có quyền Xem bấm thẻ "Lịch sử thay đổi" ở trang chi tiết để xem các lần sửa, khóa, mở khóa, gán, gỡ vai trò của người này (QT-34, Bảng 3.8).

**Luồng mở khóa**

1. Quản trị viên bấm "Mở khóa" trên tài khoản Đã khóa. Hệ thống hỏi "Mở khóa tài khoản Trưởng bộ phận QC? Hệ thống sẽ gửi mật khẩu tạm mới tới qc@mindra.vn". Quản trị viên xác nhận và nhập lại mật khẩu của mình (QT-03b).
2. Hệ thống kiểm tra bước M1a, chuyển tài khoản về Đang hoạt động, xóa khóa tạm và số lần sai (QT-05), gửi **mật khẩu tạm** mới theo QT-04, ghi nhật ký truy cập và hiện câu ở Bảng 3.6. Người được mở khóa đang giữ một trong bảy vai trò ở danh sách Gửi ngay thì Tổng giám đốc nhận ngay thông báo kiểm soát. Đang giữ vai trò Tổng giám đốc thì Tổng giám đốc kia nhận (QT-04, Bảng 3.3a).

**Luồng gỡ khóa tạm**

1. Trên tài khoản Tạm khóa, quản trị viên bấm "Gỡ khóa tạm". Không hỏi xác nhận, vì việc này chỉ cho chủ tài khoản đăng nhập lại sớm bằng mật khẩu đang có.
2. Hệ thống bỏ mọi khóa tạm của email đó, ở mọi **địa chỉ IP**, đặt số lần sai về 0 (QT-05), ghi nhật ký truy cập và hiện câu ở Bảng 3.6. Chủ tài khoản đăng nhập lại được ngay bằng mật khẩu đang có.

**Luồng khóa khẩn**

1. Người làm là Tổng giám đốc đang hoạt động ở bất kỳ pháp nhân nào, ví dụ Tổng giám đốc Hoàn Long hoặc Giám đốc Mindra. Người đó mở trang chi tiết của một người giữ vai trò Quản trị ở bất kỳ pháp nhân nào, bấm "Khóa khẩn". Nút này không phụ thuộc ô quyền (QT-10a). Hộp thoại xác nhận hiện "Khóa khẩn tài khoản Trưởng bộ phận QC? 2 phiên đang mở sẽ bị kết thúc. Trưởng bộ phận QC là quản trị viên duy nhất của Hoàn Long, Mindra; sau khi khóa cần ký văn bản để đội phát triển giao quyền quản trị". Vế sau dấu chấm phẩy chỉ hiện khi người bị khóa đúng là quản trị viên cuối cùng. Người thao tác xác nhận và nhập lại mật khẩu của mình (QT-03b).
2. Hệ thống khóa tài khoản ngay theo QT-10a, kết thúc mọi phiên, ghi nhật ký truy cập, gửi **email bảo mật** cho chủ tài khoản và thông báo kiểm soát cho Tổng giám đốc của mọi pháp nhân (Bảng 3.3a), rồi hiện câu ở Bảng 3.6. Trang chi tiết giữ nguyên, nhãn đổi thành Đã khóa, nút "Khóa khẩn" biến mất. Không kiểm QT-11.
3. Tài khoản bị khóa khẩn chỉ mở khóa được theo văn bản do Tổng giám đốc ký (QT-48a), không mở được trên màn hình (bước M1b). Pháp nhân không còn quản trị viên đang hoạt động thì Tổng giám đốc Hoàn Long ký văn bản theo QT-48a để giao quyền cho người khác. Pháp nhân không còn quản trị viên đang hoạt động mà cần chặn ngay tài khoản do người bị khóa khẩn thêm hoặc gán vai trò thì Tổng giám đốc Hoàn Long ký văn bản giao quyền quản trị (QT-48a). Người được giao khóa tài khoản đó ở luồng khóa của 4.5.

**Luồng ngoại lệ**

Số 1a đến 5a theo bước của luồng khóa; số bắt đầu bằng M theo luồng mở khóa; số bắt đầu bằng K theo luồng khóa khẩn.

1. 1a. Quản trị viên mở trang tài khoản của chính mình: không có nút "Khóa tài khoản".
2. 1b. Trang chi tiết không có nút xóa người dùng (QT-09). Chỗ thường có nút này hiện chữ xám "Tài khoản không xóa được. Hãy khóa tài khoản nếu không dùng nữa".
3. 1c. Tài khoản đã ở trạng thái Đã khóa: không có nút "Khóa tài khoản", chỉ có nút "Mở khóa" (Bảng 3.7).
4. 2a. Người bị khóa là quản trị viên đang hoạt động cuối cùng của một hoặc nhiều **pháp nhân**: hiện "Trưởng bộ phận QC là quản trị viên duy nhất của Mindra. Hãy gán vai trò Quản trị cho người khác trước khi khóa", không khóa (QT-11).
5. 2b. Người bị khóa là người giữ vai trò **Tổng giám đốc** đang hoạt động cuối cùng của một hoặc nhiều pháp nhân: hiện "Trưởng bộ phận QC là người giữ vai trò Tổng giám đốc duy nhất của Mindra. Hãy nhờ đội phát triển gán vai trò Tổng giám đốc cho người khác theo văn bản trước khi khóa", không khóa (QT-11, QT-45.3).
6. 5a. Người bị khóa đang đứng tên **kế toán trưởng**, **người đại diện theo pháp luật** của một pháp nhân, **trưởng phòng** của một **phòng ban**, hoặc **người giữ quỹ** của một **nguồn tiền** (FIN-02 QT-80). Khi đó hệ thống vẫn khóa và hiện câu theo từng việc, kèm liên kết tới các bản ghi đó (QT-43.3c). Ví dụ kế toán trưởng: "Người này đang là kế toán trưởng của Mindra. Hãy chọn người khác thay". Với trưởng phòng, câu là "Người này đang là trưởng phòng Bộ phận Kinh doanh của Hoàn Long. Đã báo bộ phận Nhân sự", và hệ thống gửi tin Lark cho người giữ vai trò Nhân sự (Bảng 3.3c). Với người giữ quỹ, hệ thống gửi thêm tin theo QT-37.3d.
7. M1a. Chủ tài khoản là **người đã nghỉ việc** (QT-43.4): hiện "Người này đã nghỉ việc. Hãy nhờ người giữ vai trò Nhân sự ghi nhận làm việc lại trước", không mở khóa (QT-10). Hồ sơ có ngày làm việc lại chưa tới thì vẫn chặn cho tới ngày đó.
8. M1b. Tài khoản bị khóa khẩn: không có nút "Mở khóa", chỗ đó hiện chữ xám "Tài khoản này do Tổng giám đốc khóa khẩn. Chỉ mở được theo văn bản của Tổng giám đốc" (QT-10a e, QT-48a).
9. K1a. Người thao tác không giữ vai trò Tổng giám đốc đang hoạt động ở pháp nhân nào, hoặc tài khoản đang xem không giữ vai trò Quản trị ở pháp nhân nào: không có nút "Khóa khẩn" (QT-10a).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Tổng giám đốc Hoàn Long có quyền Xem trên FIN-01, không giữ vai trò Quản trị | Mở trang chi tiết của trưởng bộ phận QC | Không có nút "Khóa tài khoản", "Mở khóa" (QT-31.3).<br>Không có nút "Khóa khẩn", vì trưởng bộ phận QC không giữ vai trò Quản trị (QT-10a) |
| 2 | Giả định Kế toán trưởng bị khóa, đang đứng tên kế toán trưởng của cả Hoàn Long và Mindra | Quản trị viên xác nhận khóa | Hệ thống vẫn khóa.<br>Hiện "Người này đang là kế toán trưởng của Hoàn Long, kế toán trưởng của Mindra. Hãy chọn người khác thay", kèm liên kết tới hai công ty (bước 5a) |
| 3 | Giả định công ty X đang ngừng hoạt động. Một người dùng chỉ có vai trò ở X | Quản trị viên khóa, rồi mở khóa tài khoản người đó | Cả hai việc đều làm được, dù mọi việc ghi dữ liệu khác của X bị chặn (QT-16.3) |
| 4 | Quản trị viên duy nhất tạo một tài khoản phụ, gán vai trò Kế toán, rồi bị khóa khẩn | Tổng giám đốc Hoàn Long ký văn bản giao quyền quản trị cho trưởng bộ phận chiến lược (QT-48a). Người này khóa tài khoản phụ | Tài khoản phụ Đã khóa, mọi phiên của tài khoản đó kết thúc (QT-10).<br>Không ai phải sửa tay trong cơ sở dữ liệu (QT-48) |
| 5 | Giả định pháp nhân X có hai quản trị viên, Tổng giám đốc Hoàn Long đã khóa khẩn một người. | Quản trị viên còn lại mở trang chi tiết tài khoản bị khóa khẩn. | Không có nút "Mở khóa"; chỗ đó hiện chữ xám "Tài khoản này do Tổng giám đốc khóa khẩn. Chỉ mở được theo văn bản của Tổng giám đốc" (M1b, QT-48a).<br>Tài khoản vẫn Đã khóa, không gửi mật khẩu tạm.<br>Không gửi email, không gửi tin Lark.<br>Không có số liệu. |

**Biểu đồ hoạt động: Khóa người dùng**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B{Ai khóa?}
    B -- Quản trị viên --> C0{Tài khoản của chính mình?}
    C0 -- Có --> Z0[Không có nút Khóa tài khoản] --> Z
    C0 -- Không --> C[Bấm Khóa tài khoản]
    B -- Tổng giám đốc khóa khẩn quản trị viên --> KK[Hỏi lại mật khẩu, khóa ngay, kết thúc mọi phiên, báo mọi Tổng giám đốc, không kiểm người cuối cùng] --> K
    B -- Hệ thống hết ngày nghỉ việc --> L0[Gửi tin Lark nhắc gỡ vai trò cho quản trị viên khác người nghỉ việc, không có thì Tổng giám đốc, kèm nơi đang đứng tên nếu có]
    L0 --> S{Còn hồ sơ Đang làm việc ở pháp nhân khác?}
    S -- Có --> S1[Không khóa, chỉ gỡ vai trò ở pháp nhân đã nghỉ, trừ vai trò bị chặn gỡ] --> Z([Kết thúc])
    S -- Không --> S2{Tài khoản đã Đã khóa?}
    S2 -- Có --> Z
    S2 -- Không --> G
    C --> D{Là người cuối cùng giữ vai trò Quản trị hoặc Tổng giám đốc của một pháp nhân?}
    D -- Có --> E[Báo lỗi, không khóa] --> Z
    D -- Không --> F{Quản trị viên xác nhận?}
    F -- Không --> Z
    F -- Có --> G[Chuyển tài khoản sang Đã khóa, kết thúc mọi phiên]
    G --> H[Ghi nhật ký, gửi email bảo mật cho chủ tài khoản, gửi ngay thông báo kiểm soát khi cần]
    H --> W{Khóa bằng tay và người bị khóa đang đứng tên kế toán trưởng, người đại diện, trưởng phòng hoặc người giữ quỹ?}
    W -- Có --> X[Hiện danh sách nơi đứng tên kèm liên kết để cập nhật] --> I
    W -- Không --> I[Đưa vào báo cáo ngoại lệ hằng tháng]
    I --> K([Kết thúc])
```

