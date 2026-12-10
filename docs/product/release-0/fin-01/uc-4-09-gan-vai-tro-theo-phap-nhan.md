# FIN-01 UC 4.9 Gán vai trò theo pháp nhân

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.9 Gán vai trò theo pháp nhân

**Chuẩn tham chiếu:** **ISO/IEC 27001**, **nguyên tắc ít quyền nhất**; **COSO** và Luật Kế toán 2015 về **bất kiêm nhiệm** (mục 2.3, thủ tục 4).

**Khác MISA:** **MISA** gán **vai trò** cho **người dùng** trên từng dữ liệu kế toán, không chặn cặp vai trò. Finny gán theo từng **pháp nhân**, chặn cặp vi phạm bất kiêm nhiệm, và báo **Tổng giám đốc** khi gán, gỡ bảy vai trò ở danh sách **Gửi ngay** (QT-46.1).

| Mục | Nội dung |
| --- | --- |
| Tên use case | Gán vai trò theo pháp nhân |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Quản trị viên cần gán, gỡ vai trò của từng người tại từng công ty, để mỗi người chỉ làm đúng việc ở đúng công ty. Quản trị viên cũng cần hệ thống chặn cặp vai trò **bất kiêm nhiệm**, để công ty đúng Luật Kế toán 2015. Công ty có dấu Được kiêm nhiệm thì một kế toán vẫn giữ quỹ được. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | **Quản trị viên**: **quyền** Sửa trên FIN-01 FIN_Quan tri va phan quyen tại **pháp nhân** của lần gán (QT-31, QT-32). |
| Mô tả ngắn | Quản trị viên cho một **người dùng** giữ một hoặc nhiều **vai trò** tại từng pháp nhân, hoặc gỡ vai trò. Mọi lần gán, gỡ có hiệu lực ngay. Không ai tự gán vai trò cho mình, nhưng tự gỡ được; quản trị viên không gán vai trò Tổng giám đốc (QT-45.3). |
| Điều kiện kích hoạt | Quản trị viên mở trang chi tiết người dùng, phần "Vai trò theo pháp nhân". |
| Điều kiện trước | Người thao tác đã đăng nhập, giữ vai trò Quản trị tại pháp nhân của lần gán hoặc gỡ. <br>Pháp nhân đó **đang hoạt động**. <br>Khi gán, người được gán có tài khoản đang hoạt động (khi gỡ, tài khoản Đã khóa vẫn gỡ được, 3f). |
| Quan hệ | Xem thêm: vai trò Xem báo cáo xem cả pháp nhân (4.10). |
| Quy tắc áp dụng | QT-03b, QT-07, QT-11, QT-16, QT-25, QT-26, QT-27, QT-32, QT-33, QT-34, QT-36, QT-37, QT-38, QT-43.7, QT-45, QT-46. |
| Kết quả | Lần gán hoặc gỡ có hiệu lực ngay. <br>Người đó đăng nhập lại để nhận quyền mới. |
| Kết quả khi không thành công | Vai trò giữ nguyên. <br>Phiên của người được gán không bị kết thúc. <br>Không gửi thông báo. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Phần Vai trò theo pháp nhân trên trang chi tiết người dùng**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Hoàn Long <span class="wf-right">Quản trị viên ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span class="on">Người dùng</span><span>Pháp nhân</span><span>Phòng ban</span><span>Nhân viên</span><span>Vai trò và quyền</span><span>Rà soát quyền</span><span>Phiên đăng nhập</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>Kế toán trưởng</h4>
        <small><span class="wf-chip on">Đang hoạt động</span></small>
      </div>
      <h5 class="wf-sec">Vai trò theo pháp nhân <b class="wf-n">1</b></h5>
      <div class="wf-cols">
        <div class="wf-card">
          <h5>Hoàn Long</h5>
          <table class="wf-t">
            <thead>
              <tr><th>Vai trò</th><th>Người gán</th><th>Ngày gán</th><th></th></tr>
            </thead>
            <tbody>
              <tr><td>Kế toán</td><td>Quản trị viên</td><td>04/01/2027</td><td><button class="wf-b">Gỡ</button></td></tr>
              <tr><td>Kế toán trưởng</td><td>Quản trị viên</td><td>04/01/2027</td><td><button class="wf-b">Gỡ</button></td></tr>
            </tbody>
          </table>
          <button class="wf-b primary">Gán vai trò</button> <b class="wf-n">2</b>
          <div class="wf-row">
            <span class="wf-chk">Người lập phiếu</span>
            <span class="wf-chk">Kế toán <small>(đã gán, hiện mờ)</small></span> <b class="wf-n">3a</b>
            <span class="wf-chk">Kế toán trưởng <small>(đã gán, hiện mờ)</small></span>
            <span class="wf-chk">Quản lý</span>
            <span class="wf-chk">Tổng giám đốc <small>(không gán trên màn hình, hiện mờ)</small></span> <b class="wf-n">3h</b>
            <span class="wf-chk">Quản trị <small>(cặp bị cấm, hiện mờ)</small></span> <b class="wf-n">3b</b>
            <span class="wf-chk">Xem báo cáo</span>
            <span class="wf-chk on">Thủ quỹ</span>
            <span class="wf-chk">Nhân sự</span>
          </div>
          <p><small>Vai trò không tự hết hạn. Người ngoài làm xong việc thì khóa tài khoản ở trang này</small></p>
          <div class="wf-foot"><button class="wf-b primary">Lưu</button> <b class="wf-n">4</b></div>
        </div>
        <div class="wf-card">
          <h5>Mindra</h5>
          <table class="wf-t">
            <thead>
              <tr><th>Vai trò</th><th>Người gán</th><th>Ngày gán</th><th></th></tr>
            </thead>
            <tbody>
              <tr><td>Kế toán</td><td>Quản trị viên</td><td>05/01/2027</td><td><button class="wf-b">Gỡ</button></td></tr>
              <tr><td>Kế toán trưởng</td><td>Quản trị viên</td><td>05/01/2027</td><td><button class="wf-b">Gỡ</button></td></tr>
            </tbody>
          </table>
          <button class="wf-b">Gán vai trò</button>
        </div>
      </div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Được kiêm nhiệm <b class="wf-n">3d</b></h5>
  <p>Pháp nhân này được phép cho một người giữ cả hai việc Kế toán trưởng và Thủ quỹ, vì công ty nhỏ chưa đủ người. Cặp này sẽ hiện ở màn hình rà soát quyền để theo dõi. Vẫn gán?</p>
  <div class="wf-foot"><button class="wf-b">Hủy</button><button class="wf-b primary">Vẫn gán</button></div>
</div>
<p class="wf-cap">Trạng thái (tình huống thử): Quản trị viên thử gán thêm vai trò Thủ quỹ tại Hoàn Long cho Kế toán trưởng. Hoàn Long có đánh dấu Được kiêm nhiệm nên hệ thống không chặn (bước 3d). Đây là cùng trang chi tiết người dùng ở 4.5, phần Vai trò theo pháp nhân. Trên trang của chính mình, chỗ nút Gán vai trò hiện chữ xám (bước 3e).</p>
```

**Luồng chính (gán)**

1. Hệ thống hiện mỗi pháp nhân một khối: vai trò người dùng đang giữ ở đó, người gán, ngày gán. Chỉ hiện pháp nhân mà quản trị viên có quyền Xem trên FIN-01.
2. Quản trị viên bấm "Gán vai trò" ở một pháp nhân, chọn một hoặc nhiều vai trò. Hộp chọn luôn có chữ gợi ý "Vai trò không tự hết hạn. Người ngoài làm xong việc thì khóa tài khoản ở trang này". Finny không có ô ngày hết hạn của vai trò; người ngoài như kiểm toán viên làm xong việc thì quản trị viên khóa tài khoản ở 4.5 (QT-02).
3. Hệ thống kiểm tra từng vai trò theo QT-25, QT-27, QT-36, QT-43.7, QT-45.1 và QT-45.3 (các bước 3a đến 3i). Một vai trò không đạt thì không vai trò nào được gán (QT-46.1).
4. Quản trị viên bấm "Lưu"; gán một trong bảy vai trò ở danh sách Gửi ngay thì nhập lại mật khẩu trước (QT-03b). Lần gán có hiệu lực ngay; mọi vai trò chọn trong một lần lưu là một việc, một dòng nhật ký, một tin (QT-46.1). Hệ thống ghi **nhật ký truy cập**, kết thúc mọi phiên của người được gán (QT-07), và hiện "Đã gán vai trò Kế toán cho Trưởng bộ phận QC tại Mindra".
5. Hệ thống gửi tin và đưa lần gán vào báo cáo cuối tháng theo QT-46.

**Luồng gỡ vai trò**

1. Quản trị viên bấm "Gỡ" ở một vai trò. Hệ thống hỏi "Gỡ vai trò Kế toán của Trưởng bộ phận QC tại Mindra? Người này sẽ bị đăng xuất khỏi mọi thiết bị"; quản trị viên xác nhận. Gỡ một trong bảy vai trò ở danh sách Gửi ngay thì nhập lại mật khẩu (QT-03b). Vai trò Tổng giám đốc cũng gỡ ở đây (QT-45.3).
2. Hệ thống kiểm tra QT-11, QT-38, QT-45.3 (các bước G1a, G1b, G2a, G2c, G2d), rồi gỡ ngay. QT-11 và QT-38 được kiểm tra lại lúc ghi, trong cùng giao dịch (QT-11).
3. Hệ thống kết thúc mọi phiên của người bị gỡ (QT-07), ghi nhật ký truy cập, gửi tin và đưa vào báo cáo theo QT-46. Người bị gỡ đang giữ quỹ và không còn đủ điều kiện giữ quỹ thì hệ thống gửi thêm tin **Lark** theo QT-37.3 (bước G3b).

**Luồng ngoại lệ**

Số 3a đến 3i theo bước của luồng gán; số bắt đầu bằng G theo luồng gỡ.

1. 3a. Vai trò đã được gán: hiện mờ, không chọn được (QT-25). Hai quản trị viên gán cùng một vai trò cùng lúc thì người lưu sau nhận "Vai trò Kế toán đã được gán cho Trưởng bộ phận QC tại Mindra. Hãy tải lại trang", không lưu.
2. 3b. Tạo thành cặp luôn bị cấm (QT-27 cặp 2; hoặc Quản trị với vai trò nào ngoài Quản lý và Người lập **phiếu**, QT-45.1): vai trò đó hiện mờ, không chọn được. Nếu yêu cầu vẫn gửi tới, hệ thống chặn và báo "Không gán được vì một người không được vừa là Kế toán vừa là Thủ quỹ (Luật Kế toán). Hãy chọn vai trò khác" (ví dụ: "Không gán được vì một người không được vừa là Kế toán trưởng vừa là Tổng giám đốc (kiểm soát nội bộ của Finny). Hãy chọn vai trò khác"), không lưu.
3. 3c. Tạo thành cặp Kế toán hoặc **Kế toán trưởng** với **Thủ quỹ**, pháp nhân không đánh dấu **Được kiêm nhiệm**: hiện "Không gán được vì một người không được vừa là Kế toán vừa là Thủ quỹ (Luật Kế toán). Hãy chọn vai trò khác", không lưu (QT-27).
4. 3d. Tạo thành cặp đó, pháp nhân có đánh dấu Được kiêm nhiệm: hệ thống không chặn mà hỏi lại, câu hỏi nêu vai trò người đó đang giữ. Ví dụ: "Pháp nhân này được phép cho một người giữ cả hai việc Kế toán trưởng và Thủ quỹ, vì công ty nhỏ chưa đủ người. Cặp này sẽ hiện ở màn hình rà soát quyền để theo dõi. Vẫn gán?". Quản trị viên chọn "Vẫn gán" hoặc "Hủy" (QT-36).
5. 3e. Gán vai trò cho chính mình, ở bất kỳ pháp nhân nào: trang của chính mình không có nút "Gán vai trò". Chỗ nút này hiện chữ xám "Bạn không tự gán vai trò cho chính mình được. Hãy nhờ quản trị viên khác". Nếu yêu cầu vẫn gửi tới, hiện "Bạn không tự gán vai trò cho chính mình được. Hãy nhờ quản trị viên khác", không lưu (QT-45.3). Ngoại lệ duy nhất là người tạo pháp nhân mới được tự gán vai trò Quản trị (4.6, bước 5).
6. 3f. Pháp nhân đã ngừng hoạt động: không có nút "Gán vai trò" và không có nút "Gỡ" (QT-16). Người dùng đã bị khóa: không có nút "Gán vai trò", vẫn có nút "Gỡ".
7. 3g. Tạo thành cặp Quản trị với Quản lý hoặc Người lập phiếu (QT-45.1). Pháp nhân có đánh dấu Được kiêm nhiệm: hệ thống không chặn, hỏi "Pháp nhân này được phép cho quản trị viên giữ thêm việc Quản lý, vì công ty nhỏ chưa đủ người. Cặp này sẽ hiện ở màn hình rà soát quyền để theo dõi. Vẫn gán?"; quản trị viên chọn "Vẫn gán" hoặc "Hủy". Pháp nhân không đánh dấu: hiện "Pháp nhân này chưa đánh dấu Được kiêm nhiệm. Quản trị viên chỉ được giữ thêm vai trò Quản lý và Người lập phiếu khi pháp nhân đã đánh dấu. Hãy chọn vai trò khác", không lưu.
8. 3h. Vai trò Tổng giám đốc: luôn hiện mờ, không chọn được; nếu yêu cầu vẫn gửi tới, hiện "Quản trị viên không gán được vai trò Tổng giám đốc. Hãy báo Tổng giám đốc Hoàn Long ký văn bản để đội phát triển gán", không lưu (QT-45.3, QT-48).
9. 3i. **Hồ sơ nhân viên** nối với tài khoản người được gán, ở pháp nhân của lần gán, đã có ngày nghỉ việc, kể cả hồ sơ Đã nghỉ việc: hiện "Trưởng bộ phận QC đã có ngày nghỉ việc 20/01/2027 tại Mindra. Hãy hủy ngày nghỉ việc hoặc chờ người này làm việc lại rồi mới gán vai trò", không lưu (QT-43.7).
10. G1a. Gỡ vai trò của chính mình, kể cả Quản lý, Người lập phiếu: trang của chính mình có nút "Gỡ". Hệ thống vẫn kiểm tra QT-11, QT-38 như mọi lần gỡ (bước G1b, G2a, G2c). Lần tự gỡ ghi nhật ký truy cập và vào báo cáo cuối tháng (QT-45.3).
11. G1b. Gỡ vai trò Quản trị của quản trị viên đang hoạt động cuối cùng của pháp nhân: hiện "Trưởng bộ phận QC là quản trị viên duy nhất của Mindra. Hãy gán vai trò Quản trị cho người khác trước khi gỡ", không gỡ (QT-11).
12. G2a. Gỡ vai trò Kế toán trưởng của người đang đứng tên kế toán trưởng: hiện "Trưởng bộ phận QC đang là kế toán trưởng của Mindra. Hãy chọn kế toán trưởng khác ở màn hình Pháp nhân trước khi gỡ vai trò", không gỡ (QT-38).
13. G2c. Gỡ vai trò Tổng giám đốc của người giữ vai trò Tổng giám đốc đang hoạt động cuối cùng tại pháp nhân: hiện "Đây là người giữ vai trò Tổng giám đốc đang hoạt động cuối cùng của pháp nhân. Hãy nhờ đội phát triển gán vai trò Tổng giám đốc cho người khác theo văn bản trước", không gỡ (QT-11, QT-45.3).
14. G2d. Gỡ vai trò Quản lý của người đang là **trưởng phòng** của một **phòng ban** tại pháp nhân: hệ thống hỏi "Trưởng bộ phận QC đang là trưởng phòng của Bộ phận QC. Sau khi gỡ, phiếu mới của các phòng ban này do Tổng giám đốc duyệt; phiếu đang chờ người này duyệt cần Tổng giám đốc chuyển người duyệt. Vẫn gỡ?"; chọn "Vẫn gỡ" thì gỡ (QT-26.1c).
15. G3a. Gỡ vai trò cuối cùng của một người tại pháp nhân người đó đang làm việc: vẫn gỡ. Lần đăng nhập lại, hệ thống chọn pháp nhân theo QT-08, hoặc mở trang "Hồ sơ của tôi" nếu không còn pháp nhân nào (4.1, bước 5b).
16. G3b. Người bị gỡ vai trò Kế toán, Kế toán trưởng hoặc Thủ quỹ đang giữ quỹ của một **nguồn tiền** và sau lần gỡ không còn đủ điều kiện giữ quỹ (QT-37.2): vẫn gỡ. Hệ thống gửi tin Lark theo QT-37.3 cho người giữ vai trò Quản trị của pháp nhân. Ví dụ: **người giữ quỹ** của TM-HL chỉ giữ vai trò Kế toán ở Hoàn Long và bị gỡ vai trò này (tình huống kiểm thử). Kế toán trưởng bị gỡ riêng vai trò Kế toán thì vẫn giữ Kế toán trưởng, vẫn đủ điều kiện, không có tin.

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Giả định Mindra có hai quản trị viên đang hoạt động: quản trị viên và trưởng bộ phận kinh doanh | Cùng một lúc, quản trị viên khóa tài khoản trưởng bộ phận kinh doanh, còn trưởng bộ phận kinh doanh gỡ vai trò Quản trị của quản trị viên | Chỉ việc lưu trước được ghi.<br>Việc lưu sau làm Mindra mất quản trị viên cuối cùng nên bị chặn theo QT-11, không đổi gì (QT-11a) |
| 2 | Giả định Kế toán trưởng giữ vai trò Kế toán tại công ty X. X và công ty Y đều không đánh dấu Được kiêm nhiệm | Quản trị viên gán cho người này vai trò Thủ quỹ tại Y, nơi người này không giữ Kế toán, Kế toán trưởng | Gán được, vì hai vai trò ở hai công ty khác nhau (QT-27a) |
| 3 | Giả định Kế toán trưởng chỉ giữ vai trò Kế toán trưởng tại Mindra | Quản trị viên gán cho người này vai trò Quản trị tại Hoàn Long | Hệ thống chặn, không lưu, vì quản trị viên không giữ Kế toán trưởng ở bất kỳ công ty nào (QT-45.1) |
| 4 | Nhóm chỉ có một quản trị viên. Quản trị viên cần thêm vai trò Người lập phiếu ở Mindra | Quản trị viên gán tạm vai trò Quản trị ở Mindra cho trưởng bộ phận chiến lược. Người này gán Người lập phiếu cho quản trị viên. Quản trị viên gỡ vai trò Quản trị tạm của người này | Mỗi lần gán Quản trị, gỡ Quản trị, Tổng giám đốc nhận ngay thông báo kiểm soát (Bảng 3.3a).<br>Quản trị viên giữ Người lập phiếu ở Mindra mà không tự gán (QT-45.3c) |
| 5 | Giả định, từ Release 1: công ty X chưa có Tổng giám đốc. Tổng giám đốc Hoàn Long giữ vai trò Người lập phiếu ở X và lập một phiếu ở X | Phiếu được gửi duyệt | Phiếu không chuyển cho Tổng giám đốc Hoàn Long mà chuyển Giám đốc Mindra duyệt (QT-26.1c, QT-26.1d).<br>Giám đốc Mindra mở được phiếu dù không giữ vai trò ở X (QT-26 b).<br>QC kiểm thử dòng này cùng FIN-06 FIN_Quy trinh duyet |

**Biểu đồ hoạt động: Gán vai trò**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Chọn người dùng, pháp nhân, vai trò]
    B --> S{Gán cho chính mình, gán vai trò Tổng giám đốc, hoặc hồ sơ đã có ngày nghỉ việc?}
    S -- Có --> E[Báo lỗi, không gán] --> B
    S -- Không --> C{Tạo thành cặp vai trò bị cấm?}
    C -- Không --> K[Lưu lần gán]
    C -- Có --> T{Là cặp được kiêm nhiệm và pháp nhân có đánh dấu Được kiêm nhiệm?}
    T -- Không --> E
    T -- Có --> N[Hiện thông báo Được kiêm nhiệm, không chặn]
    N --> F{Vẫn gán?}
    F -- Không --> Z([Kết thúc, không đổi gì])
    F -- Có --> K
    K --> X[Có hiệu lực ngay, kết thúc mọi phiên của người được gán]
    X --> V{Là một trong bảy vai trò Gửi ngay ở Bảng 3.3a?}
    V -- Có --> Y{Là vai trò Quản trị?}
    Y -- Có --> L[Gửi thông báo kiểm soát cho Tổng giám đốc của mọi pháp nhân, trừ người được gán] --> W
    Y -- Không --> R[Gửi thông báo kiểm soát cho Tổng giám đốc của pháp nhân, chưa có thì Tổng giám đốc của Hoàn Long, trừ người được gán] --> W
    V -- Không --> W[Đưa vào báo cáo ngoại lệ hằng tháng] --> M([Kết thúc])
```

