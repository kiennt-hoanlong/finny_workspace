# FIN-01 UC 4.8 Quản lý hồ sơ nhân viên

> Chép từ đặc tả FIN-01 v2.5 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

> Ngày 2026-12-25 (TASK-1359) đã cập nhật riêng các đoạn về hồ sơ người đã nghỉ trước khi dùng Finny theo `finny-tai-lieu-ba`, `docs/r0-fin-01.md`, commit 5f69317: mã QT-43.8 ở dòng Quy tắc áp dụng; luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny; ngoại lệ 5a (trừ câu về tài khoản nhận lương), 5b, 5k, 5l; dòng 22, 25, 43 đến 47 của bảng Kiểm thêm khi nghiệm thu; dòng Số CCCD và Trạng thái của Bảng 4.8. Phần còn lại vẫn theo bản cũ.

### 4.8 Quản lý hồ sơ nhân viên

**Chuẩn tham chiếu:** Bộ luật Lao động 2019 và Luật Bảo vệ **dữ liệu cá nhân** 2025 cho hồ sơ. **COSO**, **bất kiêm nhiệm** cho **tài khoản nhận lương**. **ISO/IEC 27001** cho việc **khóa tài khoản** khi nghỉ việc (mục 2.3, thủ tục 2, 6 và 7).

**Khác MISA:** **MISA** cho người có **quyền** sửa thẳng tài khoản ngân hàng của **nhân viên**. Finny không cho nhập thẳng: lần nhập đầu và mọi lần đổi sau đó đều cần một người khác duyệt, và nhân viên nhận email báo. Finny tự khóa tài khoản khi nhân viên nghỉ việc; MISA để **quản trị viên** tự làm.

| Mục | Nội dung |
| --- | --- |
| Tên use case | Quản lý hồ sơ nhân viên |
| Mức quan trọng | Cao |
| Ai cần, để làm gì | Trưởng bộ phận nhân sự cần khai báo hồ sơ nhân viên, ghi nghỉ việc, làm việc lại và gửi đề nghị nhập, đổi **tài khoản nhận lương**. Kế toán trưởng, hoặc Tổng giám đốc khi cần, duyệt đề nghị. Nhờ vậy lương về đúng tài khoản và tài khoản người nghỉ tự khóa đúng ngày. Tổng giám đốc cần nhận ngay **thông báo kiểm soát** về các việc ở danh sách Gửi ngay, và thấy việc khác trong báo cáo cuối tháng. Nhờ vậy Tổng giám đốc sớm phát hiện việc cấp quyền sai mà không bị ngập tin. |
| Tác nhân | Người giữ **vai trò** **Nhân sự** tại **pháp nhân** của hồ sơ, có ô quyền ở hàng FIN-01-HR (thêm, sửa, ghi nhận nghỉ việc, làm việc lại, xóa: QT-23; gửi, rút đề nghị nhập, đổi hoặc bỏ **tài khoản nhận lương**: QT-44.2). <br>Người có quyền Xem ở hàng FIN-01-HR (chỉ xem). <br>Người giữ vai trò **Kế toán trưởng** (duyệt đề nghị: Bảng 3.2). <br>**Tổng giám đốc** (duyệt đề nghị cho hồ sơ của Kế toán trưởng, và duyệt thay khi không có người duyệt khác: Bảng 3.2, QT-44.5). <br>Hệ thống (việc khi hết ngày nghỉ việc, QT-43; việc tới ngày làm việc lại, QT-23.4). |
| Mô tả ngắn | Người giữ vai trò Nhân sự khai báo hồ sơ **nhân viên** của từng **pháp nhân** để dùng làm **đối tượng công nợ** **tạm ứng**, lương trên **bút toán**, và ghi nhận khi nhân viên nghỉ việc. Kế toán xem hồ sơ để chọn nhân viên trên **chứng từ**. Đổi tài khoản nhận lương đi qua đề nghị và duyệt. |
| Điều kiện kích hoạt | Người có quyền Xem ở hàng FIN-01-HR tại **pháp nhân đang làm việc** chọn menu "Quản trị", mục "Nhân viên". <br>Hoặc người duyệt mở đường dẫn trong tin **Lark** hay mục "Đề nghị chờ tôi duyệt". |
| Điều kiện trước | Người thao tác đã đăng nhập, pháp nhân đang làm việc **đang hoạt động**. Pháp nhân đang làm việc ngừng hoạt động thì chỉ xem (QT-16.2). <br>Với việc ghi hồ sơ, người thao tác giữ vai trò Nhân sự và có ô quyền ở hàng FIN-01-HR tại đó. <br>Với việc duyệt, người duyệt hợp lệ theo QT-44.5. Việc duyệt chạy theo pháp nhân của hồ sơ, không theo pháp nhân đang làm việc (QT-44.7f). |
| Quy tắc áp dụng | QT-03b, QT-10, QT-11, QT-19, QT-21, QT-21a, QT-21b, QT-21c, QT-22, QT-23, QT-23.1a, QT-31.6, QT-32, QT-33, QT-34, QT-43, QT-43.6, QT-43.7, QT-43.8, QT-44, QT-46. |
| Kết quả | **Hồ sơ nhân viên** được lưu, chọn được trên **dòng bút toán**. <br>Hoặc **đề nghị đổi tài khoản nhận lương** được quyết định. <br>Hoặc hồ sơ chuyển Đã nghỉ việc. |
| Kết quả khi không thành công | Hồ sơ, tài khoản nhận lương và đề nghị giữ nguyên. <br>Không gửi email, tin Lark. <br>Câu báo theo luồng ngoại lệ. |

**Wireframe: Trang hồ sơ nhân viên và hộp thoại Duyệt đề nghị đổi tài khoản nhận lương**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Trưởng bộ phận nhân sự ▾</span></div>
  <div class="wf-body">
    <div class="wf-nav"><b>Quản trị</b><span>Phòng ban</span><span class="on">Nhân viên</span></div>
    <div class="wf-main">
      <div class="wf-head">
        <h4>NV012 Trưởng bộ phận QC</h4>
        <small><span class="wf-chip on">Đang làm việc</span></small>
        <span class="wf-actions">
          <button class="wf-b">Sửa</button> <b class="wf-n">S1</b>
          <button class="wf-b">Ghi nhận nghỉ việc</button> <b class="wf-n">N1</b>
          <button class="wf-b danger">Xóa</button> <b class="wf-n">X1</b>
        </span>
      </div>
      <div class="wf-tabs"><span class="on">Thông tin chung</span><span>Lịch sử thay đổi</span></div>
      <div class="wf-kv">
        <div><span>Tài khoản người dùng</span><b>qc@mindra.vn</b></div>
        <div><span>Phòng ban</span><b>Bộ phận QC</b></div>
        <div><span>Chức danh</span><b>Trưởng bộ phận QC</b></div>
        <div><span>Quản lý trực tiếp</span><b>NV001 Giám đốc Mindra</b></div>
        <div><span>Ngày vào làm</span><b>05/01/2027</b></div>
      </div>
      <h5 class="wf-sec">Tài khoản nhận lương</h5>
      <div class="wf-kv"><div><span>Ngân hàng</span><b>Vietcombank</b></div><div><span>Số tài khoản</span><b>*********6543</b> <button class="wf-b">Hiện</button></div><div><span>Tên chủ tài khoản</span><b>TRUONG BO PHAN QC</b></div></div>
      <div class="wf-msg info">Chờ duyệt: đổi tài khoản nhận lương <button class="wf-b">Rút đề nghị</button></div>
      <h5 class="wf-sec">Đề nghị đổi tài khoản nhận lương <b class="wf-n">Đ5</b></h5>
      <div class="wf-row"><span class="wf-in sel">Trạng thái: Tất cả</span></div>
      <table class="wf-t">
        <thead>
          <tr><th>Ngày gửi</th><th>Người gửi</th><th>Loại</th><th>Số tài khoản mới</th><th>Trạng thái</th><th>Người quyết định</th><th>Ngày quyết định</th><th>Lý do từ chối</th><th>Giấy tờ</th></tr>
        </thead>
        <tbody>
          <tr><td>11/01/2027</td><td>Trưởng bộ phận nhân sự</td><td>Đổi</td><td>*********9012</td><td>Chờ duyệt</td><td></td><td></td><td></td><td><button class="wf-b">Mở</button></td></tr>
          <tr><td>05/01/2027</td><td>Trưởng bộ phận nhân sự</td><td>Nhập</td><td>*********6543</td><td>Đã duyệt</td><td>Kế toán trưởng</td><td>05/01/2027</td><td></td><td><button class="wf-b">Mở</button></td></tr>
        </tbody>
      </table>
      <div class="wf-more">… và 8 trường khác (Bảng 4.8)</div>
    </div>
  </div>
</div>
<div class="wf-dlg">
  <h5>Duyệt đề nghị đổi tài khoản nhận lương <b class="wf-n">D1</b> <small>Màn của người duyệt: Kế toán trưởng</small></h5>
  <table class="wf-t">
    <thead><tr><th></th><th>Đang dùng</th><th>Đề nghị</th></tr></thead>
    <tbody>
      <tr><td>Ngân hàng</td><td>Vietcombank</td><td>Techcombank</td></tr>
      <tr><td>Số tài khoản</td><td>*********6543</td><td>1903456789012</td></tr>
      <tr><td>Tên chủ tài khoản</td><td>TRUONG BO PHAN QC</td><td>TRUONG BO PHAN QC</td></tr>
    </tbody>
  </table>
  <div class="wf-kv"><div><span>Giấy tờ ngân hàng</span><b>Giay-xac-nhan-TK.pdf</b> <button class="wf-b">Mở</button> <b class="wf-n">D3</b></div></div>
  <div class="wf-kv"><div><span>Người gửi</span><b>Trưởng bộ phận nhân sự, 11/01/2027 09:00</b></div><div><span>Lý do đổi</span><b>Đổi sang ngân hàng gần nhà</b></div></div>
  <div class="wf-foot"><button class="wf-b danger">Từ chối</button><button class="wf-b primary">Duyệt</button> <b class="wf-n">D3</b></div>
</div>
<p class="wf-cap">Trạng thái: 10:00 ngày 11/01/2027, đề nghị đổi tài khoản nhận lương của trưởng bộ phận QC gửi lúc 09:00 vẫn Chờ duyệt. Trang hồ sơ là màn của trưởng bộ phận nhân sự, người giữ vai trò Nhân sự tại Mindra, người đã gửi đề nghị theo giấy tờ ngân hàng trưởng bộ phận QC đưa. Trưởng bộ phận nhân sự thấy nút "Rút đề nghị" và không mở được hộp thoại duyệt (D1a). Hộp thoại bên dưới là màn khác, của Kế toán trưởng mở cùng lúc từ tin Lark (bước D1, D3). Nút Xóa vẫn bấm được; hồ sơ đã có tài khoản nhận lương nên bấm Xóa thì hiện câu ở X1b (QT-23.2). Số tài khoản hiện dạng che; nút Hiện ghi nhật ký truy cập (QT-21a). Mục Đề nghị đổi tài khoản nhận lương liệt kê mọi đề nghị của hồ sơ, ở mọi trạng thái (bước Đ5). Khi không có đề nghị Chờ duyệt, nút Đề nghị nhập (hồ sơ chưa có tài khoản), hoặc Đề nghị đổi và Đề nghị bỏ (đã có), nằm ở tiêu đề mục Tài khoản nhận lương. Ba nút này chỉ hiện với người giữ vai trò Nhân sự. Biểu mẫu Sửa không có ba ô tài khoản nhận lương. Người giữ vai trò Kế toán trưởng mở hộp thoại thấy dòng Giấy tờ ngân hàng ngay dưới bảng số tài khoản, bấm Mở để đối chiếu (QT-44.7a).</p>
```

**Luồng chính (thêm mới)**

1. Hệ thống hiện danh sách nhân viên của pháp nhân đang làm việc theo Bảng 3.8: mã, họ và tên, **phòng ban**, chức danh, quản lý trực tiếp, **tài khoản người dùng**, ngày nghỉ việc, trạng thái. Trên trang hồ sơ, số CCCD, **mã số thuế** cá nhân, số sổ **BHXH** và số tài khoản nhận lương hiện dạng che; người được phép bấm "Hiện" (QT-21a).
2. Người giữ vai trò Nhân sự bấm "Thêm nhân viên" và nhập thông tin theo Bảng 4.8.
3. Nếu chọn tài khoản người dùng ở danh sách tài khoản (QT-21k), hệ thống lấy họ và tên của **người dùng** đó; ô Họ và tên chỉ xem (QT-21l). Phòng ban trên hồ sơ trở thành phòng ban của người dùng tại pháp nhân này (QT-19).
4. Nếu nhân viên đã đưa giấy tờ tài khoản ngân hàng, người giữ vai trò Nhân sự nhập đủ ba thông tin (QT-44.1) và đính kèm ảnh chụp hoặc bản quét giấy tờ đó (QT-44.2). Đây là đề nghị nhập lần đầu, không phải nhập thẳng: khi lưu, hệ thống **hỏi lại mật khẩu** (QT-03b), lưu hồ sơ với ba ô tài khoản nhận lương còn trống, và tạo đề nghị chờ duyệt theo Bảng 3.2 (QT-44.2).
5. Người giữ vai trò Nhân sự bấm "Lưu". Hệ thống kiểm tra dữ liệu (các bước 5a đến 5k), báo mọi trường sai cùng một lần, lưu hồ sơ, ghi **nhật ký truy cập** và hiện câu ở Bảng 3.6. Có nhập tài khoản nhận lương thì hệ thống chốt vai trò duyệt và gửi tin Lark như bước 2 của luồng gửi đề nghị. **Email bảo mật** gửi khi đề nghị được duyệt (QT-44.8).

**Luồng sửa**

1. Người giữ vai trò Nhân sự mở hồ sơ, bấm "Sửa", đổi thông tin, bấm "Lưu"; mã nhân viên chỉ xem (QT-21). Hệ thống kiểm tra như bước 5 của luồng thêm mới, chỉ kiểm các ô vừa đổi giá trị (QT-22), lưu ngay và ghi nhật ký truy cập.
2. Ô Tài khoản người dùng nối, đổi hay bỏ đều là sửa thường, trừ các trường hợp bị chặn ở QT-43.7, trong đó có hồ sơ đang có đề nghị Chờ duyệt (bước 5i). Ô này quyết định phòng ban của người dùng (QT-19), **chủ hồ sơ** (QT-44.4) và ai nhận email bảo mật về tài khoản nhận lương (QT-44.8). Mọi lần nối, đổi, bỏ vào báo cáo cuối tháng (Bảng 3.3b).
3. Ba ô tài khoản nhận lương không sửa thẳng được; người giữ vai trò Nhân sự nhập hoặc đổi qua luồng gửi đề nghị dưới đây (QT-44.2).

**Luồng gửi đề nghị đổi tài khoản nhận lương**

1. Nhân viên đưa giấy tờ ngân hàng cho người giữ vai trò Nhân sự. Luồng này dùng cho mọi hồ sơ của pháp nhân, kể cả hồ sơ của chính người gửi và hồ sơ chưa nối tài khoản người dùng (Bảng 3.2). Biểu mẫu Sửa hồ sơ không có ba ô tài khoản nhận lương. Người đó mở hồ sơ, bấm một nút ở tiêu đề mục Tài khoản nhận lương (QT-44.2):
   - "Đề nghị nhập" khi hồ sơ chưa có tài khoản nhận lương.
   - "Đề nghị đổi" khi đã có.
   - "Đề nghị bỏ" khi nhân viên đã đóng tài khoản mà chưa có tài khoản mới.
2. Người đó chọn Ngân hàng, nhập Số tài khoản, Tên chủ tài khoản (QT-44.1) và lý do. Với đề nghị bỏ, người đó chỉ nhập lý do. Người đó đính kèm ảnh chụp hoặc bản quét giấy tờ ngân hàng, bấm "Gửi đề nghị" và nhập lại mật khẩu (QT-03b). Hệ thống kiểm tra các bước Đ2a đến Đ2h, chốt vai trò duyệt theo Bảng 3.2 và QT-44.5, lưu đề nghị ở trạng thái Chờ duyệt, ghi nhật ký truy cập, gửi tin **Lark** cho mọi người duyệt hợp lệ (QT-44.7, Bảng 3.3c) và hiện câu ở Bảng 3.6.
3. Khi đề nghị còn Chờ duyệt, người gửi thấy nút "Rút đề nghị" ngay trên hồ sơ này. Bấm và xác nhận thì đề nghị sang Đã rút, ghi nhật ký truy cập. Người khác chỉ thấy dòng "Chờ duyệt: đổi tài khoản nhận lương" (QT-44.6).
4. Khi người duyệt quyết định, người gửi nhận tin Lark kết quả (Bảng 3.3c).
5. Mọi đề nghị của hồ sơ, ở mọi trạng thái, hiện ở mục "Đề nghị đổi tài khoản nhận lương" ngay dưới mục Tài khoản nhận lương (Bảng 3.8). Người có quyền Xem ở hàng FIN-01-HR tại pháp nhân của hồ sơ xem được. Nút "Mở" giấy tờ chỉ hiện với bốn người ở QT-44.2, và mỗi lần mở ghi nhật ký truy cập.

**Luồng duyệt đề nghị đổi tài khoản nhận lương**

1. Người duyệt bấm đường dẫn trong tin Lark: hệ thống mở thẳng hộp thoại duyệt. Hoặc người duyệt chọn mục "Đề nghị chờ tôi duyệt" ở menu tài khoản: hệ thống hiện các đề nghị đang chờ mình theo vai trò duyệt đã chốt (QT-44.5), cột, lọc và sắp xếp theo Bảng 3.8. Người duyệt mở một dòng. Chỉ người duyệt hợp lệ theo vai trò đã chốt mở được hộp thoại, không cần ô quyền (QT-44.7, bước D1a). Hộp thoại chạy theo pháp nhân của hồ sơ, không cần chuyển pháp nhân đang làm việc (QT-44.7f).
2. Hộp thoại hiện ba thông tin của tài khoản nhận lương đang dùng và của tài khoản nhận lương mới. Hộp thoại cũng hiện giấy tờ ngân hàng kèm nút "Mở", người gửi, thời điểm gửi, lý do. Đề nghị bỏ thì cột Đề nghị để trống. Số tài khoản đang dùng ở dạng che. Số tài khoản mới hiện đủ để người duyệt đối chiếu, và lần mở hộp thoại ghi nhật ký truy cập (QT-21a, QT-44.7b). Số tài khoản mới đang là tài khoản nhận lương của hồ sơ khác không cùng số CCCD, ở bất kỳ pháp nhân nào, thì hiện "Lưu ý: số tài khoản mới đang là tài khoản nhận lương của NV012".
3. Người duyệt bấm "Mở" để xem giấy tờ ngân hàng và tự đối chiếu (QT-44.7a), rồi bấm "Duyệt" và nhập lại mật khẩu (QT-03b), hoặc bấm "Từ chối" và nhập lý do. Hệ thống kiểm tra các bước D3a đến D3e.
4. Duyệt: hệ thống chép tài khoản nhận lương mới vào hồ sơ; đề nghị bỏ thì để trống ba ô. Hệ thống ghi thời điểm đổi, chuyển đề nghị sang Đã duyệt. Người gửi nhận tin Lark. Email bảo mật gửi theo QT-44.8. Số tài khoản mới trùng hồ sơ khác thì Tổng giám đốc nhận ngay **thông báo kiểm soát** (QT-44.7b). Từ chối: hồ sơ giữ tài khoản nhận lương đang dùng, đề nghị sang Bị từ chối, người gửi nhận tin Lark kèm lý do. Duyệt sinh hai dòng nhật ký truy cập cùng mã truy vết. Một là dòng Sửa trên đề nghị, từ Chờ duyệt thành Đã duyệt. Hai là dòng Sửa trên hồ sơ nhân viên, ở ba ô tài khoản nhận lương, giá trị che theo QT-21a. Người thao tác của cả hai dòng là người duyệt, cột Phân hệ là FIN-01-HR. Từ chối chỉ sinh dòng Sửa trên đề nghị. Nhờ vậy phần Lịch sử thay đổi của hồ sơ có mốc đổi tài khoản nhận lương (FIN-21 4.3).

**Luồng ghi nhận nghỉ việc**

1. Người giữ vai trò Nhân sự mở hồ sơ, bấm "Ghi nhận nghỉ việc", nhập ngày nghỉ việc.
2. Còn **số dư** tạm ứng thì hệ thống hiện cảnh báo theo QT-23.3: "Nhân viên còn khoản tạm ứng chưa trả lại công ty. Hệ thống đã báo kế toán"; người ghi nhận chọn "Vẫn ghi nhận" hoặc "Hủy". Chọn "Vẫn ghi nhận" thì người giữ vai trò Kế toán, Kế toán trưởng nhận tin Lark (QT-23.3, Bảng 3.3c). Người này đang là trưởng phòng thì hệ thống nhắc, không chặn: "Người này đang là trưởng phòng Bộ phận QC. Hãy chọn trưởng phòng mới".
3. Hệ thống lưu ngày nghỉ việc và ghi nhật ký truy cập. Ngày nghỉ việc là ngày làm việc cuối cùng: hồ sơ vẫn Đang làm việc tới hết ngày đó (QT-43). Ngày nghỉ việc là hôm nay hoặc đã qua thì trước khi lưu hệ thống hỏi xác nhận: "Hồ sơ NV012 sẽ chuyển Đã nghỉ việc lúc 00:00 ngày 21/01/2027. Tài khoản Trưởng bộ phận QC chỉ bị khóa khi người này không còn hồ sơ Đang làm việc nào khác. Cần khóa ngay thì báo quản trị viên" (hồ sơ chưa nối tài khoản thì bỏ câu thứ hai); các việc ở bước 5 chạy lúc 00:00 kế tiếp, không làm ngay (QT-43, QT-43.2, QT-43.2a). Ngày trong câu là ngày mai, tính từ hôm nay. Ví dụ: ghi ngày nghỉ việc 15/03/2027 vào ngày 28/03/2027 thì câu là "Hồ sơ NV012 sẽ chuyển Đã nghỉ việc lúc 00:00 ngày 29/03/2027. …". Hồ sơ của người giữ một trong bảy vai trò ở danh sách **Gửi ngay**, hoặc hồ sơ của chính người ghi, thì Tổng giám đốc nhận ngay thông báo kiểm soát. Người dùng đang nối với hồ sơ nhận email bảo mật (QT-23.1a).
4. Khi hồ sơ còn Đang làm việc, người giữ vai trò Nhân sự bấm "Sửa ngày nghỉ việc" để nhập ngày khác. Hoặc người đó bấm "Hủy nghỉ việc" để xóa ngày nghỉ việc (QT-43.5); hệ thống hỏi "Hủy ngày nghỉ việc 20/01/2027 của NV012? Hồ sơ giữ Đang làm việc và chủ tài khoản nhận email báo" và người đó xác nhận. Hệ thống lưu và ghi nhật ký truy cập. Người dùng đang nối với hồ sơ nhận email bảo mật, kể cả khi hủy (QT-23.1a).
5. Hết ngày nghỉ việc, hệ thống làm các việc ở QT-43.1 đến QT-43.3, theo thứ tự ở QT-43.6: chuyển hồ sơ sang Đã nghỉ việc, tự khóa tài khoản khi người đó không còn hồ sơ Đang làm việc ở pháp nhân nào, còn thì chỉ gỡ vai trò ở pháp nhân này (QT-43.2, QT-43.2a). Hồ sơ có nối tài khoản người dùng thì gửi tin Lark cho **quản trị viên** khác người nghỉ việc (QT-43.3, QT-46.7).
6. Quản trị viên gỡ vai trò của người đó ở 4.9.

**Luồng làm việc lại**

1. Người giữ vai trò Nhân sự mở hồ sơ Đã nghỉ việc chưa có ngày làm việc lại, bấm "Làm việc lại", nhập ngày làm việc lại. Ngày nghỉ việc bị ghi nhầm thì người đó bấm nút riêng "Sửa ngày nghỉ ghi nhầm". Hệ thống mở cùng hộp, ô **Ghi nhầm ngày nghỉ việc** đã chọn sẵn thay cho nhập ngày. Khi đó hệ thống đưa hồ sơ về Đang làm việc ngay, giữ ngày vào làm cũ, xóa ngày nghỉ việc và dấu đã xét nghỉ việc, ghi nhật ký truy cập, đưa lần này vào báo cáo cuối tháng (QT-23.4a, Bảng 3.3b), gửi quản trị viên khác người làm việc lại tin Lark theo QT-23.4a và hiện câu ở Bảng 3.6. Tài khoản đã bị tự khóa vẫn Đã khóa; quản trị viên mở khóa ở 4.5.
2. Hệ thống lưu ngày làm việc lại và ghi nhật ký truy cập. Ngày làm việc lại là hôm nay hoặc đã qua thì hệ thống làm ngay bước 4. Ngày trong tương lai thì hồ sơ vẫn Đã nghỉ việc tới ngày đó (QT-23.4).
3. Trước ngày làm việc lại, người giữ vai trò Nhân sự bấm "Sửa ngày làm việc lại" để nhập ngày khác, kiểm tra như bước 2. Hoặc bấm "Hủy làm việc lại": hệ thống hỏi "Hủy ngày làm việc lại 01/03/2027 của NV012? Hồ sơ giữ Đã nghỉ việc". Xác nhận thì hệ thống xóa ngày làm việc lại, hồ sơ giữ Đã nghỉ việc. Cả hai việc ghi nhật ký truy cập.
4. Tới ngày làm việc lại, hệ thống đưa chính hồ sơ này về Đang làm việc, đặt ngày làm việc lại làm ngày vào làm, xóa ngày nghỉ việc, ngày làm việc lại và dấu đã xét nghỉ việc (QT-23.4), và gửi quản trị viên khác người làm việc lại tin Lark theo QT-23.4a. Hệ thống không tự mở khóa: quản trị viên mở khóa (4.5) và gán lại vai trò nếu đã gỡ (4.9).

**Luồng xóa**

1. Người giữ vai trò Nhân sự bấm "Xóa" trên hồ sơ tạo nhầm. Hệ thống kiểm tra QT-23 rồi hỏi "Xóa hồ sơ NV012 Trưởng bộ phận QC tại Mindra? Việc này không hoàn tác được". Xác nhận thì hệ thống xóa và ghi nhật ký truy cập. Vướng nhiều điều cùng lúc thì hiện mọi câu vướng, mỗi câu một dòng, theo thứ tự X1a đến X1e, giống mục 6, dòng 8.

**Luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny**

1. Người giữ vai trò Nhân sự bấm "Thêm nhân viên", chọn ô "Đã nghỉ trước 01/01/2027". Biểu mẫu có bốn ô bắt buộc: mã nhân viên theo mã đang dùng trên MISA, viết theo quy tắc ký tự của ô mã (mục 6, dòng 22 c), họ và tên, phòng ban, ngày nghỉ việc. Ô Số CCCD không bắt buộc. Ô Tài khoản người dùng ẩn (QT-43.8).
2. Người đó bấm "Lưu". Hệ thống kiểm tra như bước 5a, 5b, 5d, 5f, 5g, 5k và 5l của luồng thêm mới. Bước 5d và 5g chỉ kiểm khi người nhập có điền số CCCD, mã số thuế hoặc số sổ BHXH. Hệ thống lưu hồ sơ ở trạng thái Đã nghỉ việc, không nối tài khoản, không chạy việc 00:00. Hệ thống hiện "Đã thêm hồ sơ nhân viên NV0019" (Bảng 3.6).

**Luồng ngoại lệ**

Số 5a đến 5l theo bước của luồng thêm mới, cũng dùng cho luồng sửa. Số bắt đầu bằng Đ theo luồng gửi đề nghị. D theo luồng duyệt. N theo luồng ghi nhận nghỉ việc. L theo luồng làm việc lại. X theo luồng xóa.

1. 2a. Người mở màn hình không giữ vai trò Nhân sự tại pháp nhân, hoặc không có ô quyền tương ứng, ví dụ kế toán hay quản trị viên: chỉ xem. Không có các nút ghi hồ sơ (QT-23.1) và ba ô tài khoản nhận lương chỉ xem, kể cả khi còn trống (QT-44.2). Chỗ nút "Thêm nhân viên" và các nút ghi hồ sơ hiện chữ xám "Chỉ người giữ vai trò Nhân sự thêm, sửa được".
2. 2b. Người không giữ vai trò Nhân sự hoặc không có ô Sửa ở hàng FIN-01-HR tại pháp nhân của hồ sơ: không có các nút đề nghị nhập, đổi, bỏ và rút đề nghị (QT-44.2).
3. 2c. Người không có quyền Xem ở hàng FIN-01-HR không có mục "Nhân viên", nên không thấy **dữ liệu cá nhân** của ai (QT-21).
4. 5a. Thiếu mã, họ và tên, phòng ban hoặc số CCCD (trừ khi chỉ ghi, sửa, hủy ngày nghỉ việc hoặc Làm việc lại, QT-21), hoặc nhập tài khoản nhận lương mà thiếu một trong ba thông tin: đánh dấu đỏ trường thiếu, hiện "Chưa nhập Họ và tên. Hãy nhập Họ và tên", không lưu. Hồ sơ ở QT-43.8 còn Đã nghỉ việc thì không kiểm số CCCD.
5. 5b. Mã nhân viên đã có trong pháp nhân: hiện "Mã nhân viên NV0019 đã có ở Mindra. Hãy nhập mã nhân viên khác" (MSG-CHUNG-24), không lưu (QT-21). Mã nhân viên có ký tự ngoài danh sách: gõ thì ô không nhận ký tự đó; dán chuỗi có dấu cách, chữ có dấu hoặc ký tự ngoài danh sách thì ô đánh dấu đỏ, hiện "Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại", không lưu (MSG-CHUNG-19). Phần ký tự ngoài danh sách hiện chỉ áp cho luồng thêm hồ sơ người đã nghỉ trước khi dùng Finny (TASK-1359); hồ sơ thường chờ TASK-1288.
6. 5c. Tài khoản người dùng đã nối với hồ sơ khác trong cùng pháp nhân: hiện "Người dùng này đã có hồ sơ nhân viên NV012 tại pháp nhân này. Hãy chọn người dùng khác", không lưu (QT-21).
7. 5d. Số **CCCD**, mã số thuế cá nhân hoặc số sổ BHXH đã có ở hồ sơ khác trong cùng pháp nhân: hiện "Số CCCD đã có ở hồ sơ nhân viên NV012. Hãy kiểm tra lại", không lưu (QT-21).
8. 5e. Số tài khoản không đạt QT-44.1: hiện "Số tài khoản không hợp lệ. Hãy nhập từ 6 đến 20 chữ số", không lưu.
9. 5f. Quản lý trực tiếp là chính nhân viên hoặc hồ sơ không Đang làm việc, hoặc phòng ban, quản lý trực tiếp thuộc pháp nhân khác, hoặc phòng ban Ngừng dùng: người, phòng ban đó không có trong danh sách chọn. Nếu yêu cầu vẫn gửi tới, hệ thống báo theo nguyên nhân, không lưu (QT-20, QT-22). Quản lý trực tiếp là chính nhân viên: "Quản lý trực tiếp không được là chính nhân viên này. Hãy chọn người khác". Quản lý trực tiếp đã nghỉ việc hoặc thuộc pháp nhân khác: "Quản lý trực tiếp NV012 không còn làm việc tại pháp nhân này. Hãy chọn người đang làm việc tại đây". Phòng ban ngừng dùng hoặc thuộc pháp nhân khác: "Phòng ban QC đang ngừng dùng hoặc không thuộc pháp nhân này. Hãy chọn phòng ban đang dùng của pháp nhân này".
10. 5g. Số CCCD hoặc số sổ BHXH sai định dạng ở Bảng 4.8: hiện "Số CCCD không hợp lệ. Hãy nhập đúng 12 chữ số", không lưu. **Mã số thuế** cá nhân sai định dạng: hiện "Mã số thuế cá nhân phải có 10 hoặc 12 chữ số. Hãy nhập lại", không lưu.
11. 5h. Tài khoản người dùng chọn để nối đã bị khóa: không có trong danh sách chọn. Nếu yêu cầu vẫn gửi tới, hiện "Tài khoản Trưởng bộ phận QC đã bị khóa. Hãy chọn người khác", không lưu (QT-21).
12. 5i. Bỏ nối hoặc đổi tài khoản người dùng trái QT-43.7: hiện "Không đổi được tài khoản đăng nhập của hồ sơ này vì hồ sơ đã có ngày nghỉ việc 20/01/2027. Hãy giữ nguyên tài khoản đăng nhập", không lưu. Lý do khác thay vào chỗ lý do. Các lý do khác: người này đã nghỉ việc mà tài khoản còn mở; hồ sơ đã nghỉ việc và đã có tài khoản nhận lương; hồ sơ đang có đề nghị đổi tài khoản nhận lương chờ duyệt (QT-43.7f).
13. 5j. Số tài khoản nhận lương vừa nhập đang là tài khoản nhận lương của hồ sơ khác không cùng số CCCD, ở bất kỳ pháp nhân nào: hệ thống cảnh báo người giữ vai trò Nhân sự "Số tài khoản này đang là tài khoản nhận lương của NV012. Hãy kiểm tra lại trước khi lưu", cho chọn "Vẫn lưu" hoặc "Sửa lại". Chọn "Vẫn lưu" thì gửi đề nghị, và lần gửi vào báo cáo cuối tháng (QT-44.7b, Bảng 3.3b).
14. 5k. Ngày vào làm, ngày nghỉ việc hoặc ngày làm việc lại có năm trước 2000 hoặc sau năm sau của năm hiện tại: hiện câu nêu đúng tên ô sai, không lưu. Ví dụ ô Ngày vào làm: "Ngày vào làm có năm không hợp lý. Hãy kiểm tra lại năm"; ô Ngày nghỉ việc: "Ngày nghỉ việc có năm không hợp lý. Hãy kiểm tra lại năm".
15. 5l. Thêm hồ sơ người đã nghỉ trước khi dùng Finny mà ngày nghỉ việc từ 01/01/2027 trở đi: hiện "Chỉ thêm hồ sơ đã nghỉ việc cho người nghỉ trước 01/01/2027. Hãy thêm như hồ sơ thường rồi ghi nhận nghỉ việc", không lưu (QT-43.8).
16. Đ1a. Hồ sơ đã có một đề nghị Chờ duyệt: không có nút "Đề nghị nhập", "Đề nghị đổi", "Đề nghị bỏ". Hồ sơ hiện dòng "Chờ duyệt: đổi tài khoản nhận lương", kèm nút "Rút đề nghị" nếu chính mình là người gửi (QT-44.6).
17. Đ2a. Thiếu Ngân hàng, Số tài khoản, Tên chủ tài khoản hoặc lý do đổi (đề nghị bỏ chỉ cần lý do): đánh dấu đỏ trường thiếu, hiện "Chưa nhập Số tài khoản. Hãy nhập đủ các trường bắt buộc", không gửi.
18. Đ2b. Số tài khoản không đạt QT-44.1, sau khi đã tự bỏ dấu cách, dấu gạch: hiện "Số tài khoản không hợp lệ. Hãy nhập từ 6 đến 20 chữ số", không gửi.
19. Đ2c. Cả ba thông tin giống tài khoản nhận lương đang dùng (QT-44.2): hiện "Tài khoản nhận lương mới trùng tài khoản nhận lương đang dùng. Hãy kiểm tra lại", không gửi.
20. Đ2d. Không có người duyệt hợp lệ ở cột Người duyệt của Bảng 3.2: hệ thống vẫn gửi, chốt vai trò duyệt là **Tổng giám đốc** theo QT-44.5 và hiện "Đã gửi đề nghị. Người duyệt là Tổng giám đốc vì không có người duyệt khác". Không có lần nào bị chặn vì thiếu người duyệt.
21. Đ2e. Trong lúc điền hộp thoại, một đề nghị khác cho cùng hồ sơ vừa được gửi: hiện "Hồ sơ đã có một đề nghị đang chờ duyệt. Hãy chờ kết quả hoặc rút đề nghị đó", không gửi (QT-44.6).
22. Đ2f. Số tài khoản mới đang là tài khoản nhận lương của hồ sơ khác: cảnh báo như bước 5j, với nút "Vẫn gửi" hoặc "Sửa lại" (QT-44.7b).
23. Đ2g. Số tài khoản mới trùng số mới của một đề nghị Chờ duyệt khác ở hồ sơ khác số CCCD. Hệ thống cảnh báo "Số tài khoản này đang chờ duyệt cho NV004. Hãy kiểm tra lại trước khi gửi", với nút "Vẫn gửi" và "Sửa lại" (QT-44.7b). Bước 5j cũng kiểm tra trường hợp này khi thêm hồ sơ.
24. Đ2h. Chưa đính kèm giấy tờ ngân hàng: hiện "Hãy đính kèm giấy tờ ngân hàng của nhân viên trước khi gửi đề nghị", không gửi. Tệp không phải PDF, ảnh hoặc lớn hơn 20 MB: hiện "Tệp giấy tờ ngân hàng không hợp lệ. Hãy tải lên tệp PDF hoặc ảnh, tối đa 20 MB", không gửi (QT-44.2). Bước 5 của luồng thêm mới cũng kiểm tra điều này khi có nhập tài khoản nhận lương.
25. Đ3a. Bấm "Rút đề nghị" khi đề nghị vừa được quyết định: hiện "Đề nghị không còn chờ duyệt. Hãy tải lại trang để xem kết quả", không đổi gì.
26. D1a. Người mở đường dẫn hoặc hộp thoại không phải người duyệt hợp lệ theo vai trò đã chốt, ví dụ chính người gửi hoặc chủ hồ sơ: hệ thống không mở hộp thoại duyệt và hiện câu báo không có quyền ở mục 6, dòng 11 (QT-44.5, QT-44.7).
27. D3a. Bấm "Từ chối" mà không nhập lý do: hiện "Chưa nhập lý do từ chối. Hãy nhập lý do", không lưu.
28. D3b. Đề nghị vừa được người khác quyết định hoặc vừa được rút: hiện "Đề nghị không còn chờ duyệt. Hãy tải lại trang để xem kết quả", không đổi gì (QT-44.7).
29. D3c. Pháp nhân của hồ sơ đang ngừng hoạt động: hiện "Pháp nhân đang ngừng hoạt động. Hãy chờ pháp nhân hoạt động lại hoặc báo quản trị viên tại Hoàn Long", không đổi gì; người gửi bấm "Rút đề nghị" cũng nhận câu này (QT-16.2).
30. D3d. Nhập sai mật khẩu khi bấm "Duyệt": xử lý như 4.2, bước 2f, không duyệt (QT-03b).
31. D3e. Tài khoản nhận lương đang dùng của hồ sơ đã khác lúc gửi đề nghị: hiện "Tài khoản nhận lương của hồ sơ đã đổi sau khi đề nghị được gửi. Hãy từ chối đề nghị này và nhờ người gửi gửi lại", không duyệt (QT-44.7b).
32. N1a. Ngày nghỉ việc trước ngày vào làm: hiện "Ngày nghỉ việc trước ngày vào làm. Hãy nhập lại ngày nghỉ việc", không lưu.
33. N1b. Hồ sơ Đang làm việc đã có ngày nghỉ việc chưa tới: không có nút "Ghi nhận nghỉ việc"; có nút "Sửa ngày nghỉ việc" và "Hủy nghỉ việc" (QT-43.5).
34. N1c. Ngày nghỉ việc cách hôm nay hơn 90 ngày, về trước hay về sau: hệ thống cảnh báo "Ngày nghỉ việc 20/01/2027 cách hôm nay hơn 90 ngày. Hãy kiểm tra lại trước khi lưu", cho chọn "Vẫn lưu" hoặc "Sửa lại".
35. N4a. Hồ sơ đã chuyển Đã nghỉ việc: không có nút "Sửa ngày nghỉ việc", "Hủy nghỉ việc". Người đó quay lại thì dùng "Làm việc lại". Ngày nghỉ việc nhập nhầm thì bấm "Sửa ngày nghỉ ghi nhầm" (QT-43.5).
36. L1a. Ngày làm việc lại, khi nhập hay sửa, không sau ngày nghỉ việc: hiện "Ngày làm việc lại không sau ngày nghỉ việc 20/01/2027. Hãy nhập ngày sau ngày đó", không lưu (QT-23.4).
37. L1b. Hồ sơ đã có ngày làm việc lại: không có nút "Làm việc lại" và "Sửa ngày nghỉ ghi nhầm". Có nút "Sửa ngày làm việc lại" và "Hủy làm việc lại" (QT-23.4).
38. L3a. Đã tới ngày làm việc lại, hồ sơ đã về Đang làm việc: không có nút "Sửa ngày làm việc lại", "Hủy làm việc lại". Muốn nghỉ lại thì ghi nhận nghỉ việc (QT-23.4).
39. X1a. Hồ sơ đã **phát sinh** bút toán, số dư, **phiếu** hoặc chứng từ: hiện "Nhân viên đã có bút toán, phiếu, chứng từ hoặc số dư nên không xóa được. Hãy ghi nhận nghỉ việc", không xóa (QT-23.2).
40. X1b. Hồ sơ đã có tài khoản nhận lương: hiện "Hồ sơ đã có tài khoản nhận lương nên không xóa được. Hãy ghi nhận nghỉ việc", không xóa (QT-23.2).
41. X1c. Hồ sơ đã có đề nghị đổi tài khoản nhận lương, ở bất kỳ trạng thái nào: hiện "Hồ sơ đã có đề nghị đổi tài khoản nhận lương nên không xóa được. Hãy ghi nhận nghỉ việc", không xóa (QT-23.2).
42. X1d. Hồ sơ đang là quản lý trực tiếp của hồ sơ khác: hiện "Hồ sơ này đang là quản lý trực tiếp của NV012. Hãy đổi quản lý trực tiếp của các hồ sơ đó trước", không xóa (QT-23.2).
43. X1e. Hồ sơ đang là **trưởng phòng** của một phòng ban: hiện "Hồ sơ này đang là trưởng phòng của Bộ phận QC. Hãy đổi trưởng phòng của các phòng ban đó trước", không xóa (QT-23.2).

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu. Dòng 22, 25, 43 đến 47 giữ số của bản BA ngày 2026-12-25 (hồ sơ người đã nghỉ trước khi dùng Finny); các dòng 23, 24, 26 đến 42 của bản đó chưa chép.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Mindra đã có hồ sơ mã NV012 | Trưởng bộ phận nhân sự thêm hồ sơ mã NV012 ở Hoàn Long | Lưu được, vì mã nhân viên chỉ cần duy nhất trong từng công ty (QT-21) |
| 2 | Tài khoản qc@mindra.vn đã nối với hồ sơ NV012 ở Mindra | Trưởng bộ phận nhân sự nối tài khoản đó với một hồ sơ ở Hoàn Long | Lưu được, vì ở mỗi công ty một tài khoản nối được một hồ sơ (QT-21) |
| 3 | Trưởng bộ phận QC đổi email từ qc@mindra.vn sang qc.moi@mindra.vn cách đây 20 ngày | Kế toán trưởng duyệt đề nghị đổi tài khoản nhận lương của NV012 | Cả hai địa chỉ nhận email bảo mật, mỗi địa chỉ một email.<br>Email chỉ hiện 4 chữ số cuối của số tài khoản (QT-44.8) |
| 4 | Giả định quản trị viên tại Hoàn Long bật ô Sửa ở hàng FIN-01-HR cho vai trò Kế toán | Kế toán trưởng mở hồ sơ NV012 | Vẫn chỉ xem được, vì người này không giữ vai trò Nhân sự (QT-23.1) |
| 5 | Giả định trưởng bộ phận kinh doanh có hồ sơ ở Hoàn Long và ở Mindra, cả hai cùng ngày nghỉ việc 20/01/2027 | Việc chạy lúc 00:00 ngày 21/01/2027 | Cả hai hồ sơ chuyển Đã nghỉ việc trước, rồi hệ thống mới xét khóa. Vì vậy tài khoản bị khóa ngay trong lần chạy đó.<br>Quản trị viên nhận hai tin Lark, mỗi công ty một tin (QT-43.3, QT-43.6) |
| 6 | Giả định Kế toán trưởng có thêm hồ sơ Đang làm việc ở Mindra | Hồ sơ ở Hoàn Long hết ngày nghỉ việc | Tài khoản giữ mở. Hệ thống tự gỡ vai trò Kế toán ở Hoàn Long, và Tổng giám đốc Hoàn Long nhận ngay thông báo kiểm soát.<br>Vai trò Kế toán trưởng giữ nguyên, vì người này đứng tên kế toán trưởng của Hoàn Long.<br>Quản trị viên nhận tin Lark báo không gỡ được vai trò này (QT-43.2a, QT-43.2c) |
| 7 | Giả định Kế toán trưởng có thêm hồ sơ Đang làm việc ở công ty X đang ngừng hoạt động | Hồ sơ ở Hoàn Long hết ngày nghỉ việc | Tài khoản không bị khóa, vì hồ sơ ở X vẫn tính là Đang làm việc (QT-43.4) |
| 8 | Giả định Giám đốc Mindra là người duy nhất giữ vai trò Tổng giám đốc của Mindra, và hết ngày nghỉ việc | Việc chạy lúc 00:00 | Hồ sơ sang Đã nghỉ việc, tài khoản tự khóa, không bị chặn (QT-11, QT-43.2).<br>Tổng giám đốc Hoàn Long nhận ngay thông báo kiểm soát rằng Mindra không còn Tổng giám đốc đang hoạt động (QT-43.2c).<br>Giám đốc Mindra không nhận tin về chính mình (QT-46.7) |
| 9 | Giả định công ty X đang ngừng hoạt động. Một nhân viên chỉ có hồ sơ Đang làm việc ở X, đã nối tài khoản, có ngày nghỉ việc | Hết ngày nghỉ việc | Hồ sơ vẫn chuyển Đã nghỉ việc, tài khoản vẫn tự khóa (QT-16.3).<br>Tới ngày làm việc lại của một hồ sơ ở X, hồ sơ đó cũng về Đang làm việc |
| 10 | Giả định hồ sơ NV012 có ngày nghỉ việc 20/01/2027. Hồ sơ của cùng người ở Hoàn Long có ngày làm việc lại 21/01/2027 | Việc chạy lúc 00:00 ngày 21/01/2027 | Hệ thống làm việc làm lại trước, chuyển nghỉ việc sau, rồi mới xét khóa.<br>Tài khoản không bị khóa (QT-43.6) |
| 11 | Giả định quản trị viên là quản trị viên duy nhất của Mindra, và chính người này làm việc lại | Hồ sơ của người này về Đang làm việc ngày 01/03/2027 | Tin Lark "Quản trị viên làm việc lại từ 01/03/2027. Hãy mở khóa tài khoản và gán lại vai trò nếu đã gỡ" gửi Giám đốc Mindra, không gửi người này (QT-23.4a, QT-46.7) |
| 12 | Hồ sơ NV012 Đã nghỉ việc | Trưởng bộ phận nhân sự gửi đề nghị đổi tài khoản nhận lương để trả lương còn lại | Gửi được như với hồ sơ Đang làm việc (QT-44.2) |
| 13 | Trưởng bộ phận nhân sự chỉ giữ vai trò Nhân sự ở Mindra, không có quyền nào trên FIN-03 | Mở ô Ngân hàng trong hộp thoại đề nghị | Chọn được trong danh mục ngân hàng nạp sẵn.<br>Không có ô ghi tay tên ngân hàng (QT-44.1) |
| 14 | Giả định Kế toán trưởng có thêm hồ sơ ở Mindra, chưa nối tài khoản, cùng số CCCD với hồ sơ NV002 ở Hoàn Long | Trưởng bộ phận nhân sự gửi đề nghị cho hồ sơ ở Mindra | Đây vẫn là hồ sơ của chính Kế toán trưởng, nên Giám đốc Mindra duyệt (QT-44.4) |
| 15 | Giả định tài khoản Kế toán trưởng đang khóa lúc trưởng bộ phận nhân sự gửi đề nghị cho hồ sơ NV003 ở Hoàn Long, hồ sơ của chính trưởng bộ phận nhân sự. Sau đó Kế toán trưởng được mở khóa | Kế toán trưởng mở đề nghị | Vẫn là Tổng giám đốc Hoàn Long duyệt, vì người duyệt đã chốt lúc gửi (QT-44.5) |
| 16 | Kế toán trưởng mở cùng một đề nghị trên hai thiết bị, đã duyệt ở thiết bị thứ nhất | Bấm "Duyệt" ở thiết bị thứ hai | Hiện câu ở bước D3b, không đổi gì (QT-44.7) |
| 17 | Giả định quản trị viên là quản trị viên duy nhất của Hoàn Long và Mindra, và nghỉ việc | Tới 00:00 sau ngày làm việc cuối cùng | Tài khoản của người này tự khóa, dù là quản trị viên cuối cùng (QT-43.2).<br>Tổng giám đốc Hoàn Long và Giám đốc Mindra mỗi người nhận đúng một thông báo kiểm soát, liệt kê các công ty mất quản trị viên (QT-43.2c) |
| 18 | Tình huống ở dòng 17 | Hệ thống gửi tin Lark báo nghỉ việc (QT-43.3) | Quản trị viên không nhận tin nào về chính mình.<br>Tin của Hoàn Long gửi Tổng giám đốc Hoàn Long, tin của Mindra gửi Giám đốc Mindra (QT-46.7) |
| 19 | Trưởng bộ phận nhân sự gửi đề nghị đổi cho NV012, kèm tệp Giay-xac-nhan-TK.pdf | Kế toán trưởng mở đề nghị từ tin Lark, bấm "Mở" ở dòng Giấy tờ ngân hàng | Tệp mở được ngay trong hộp thoại duyệt.<br>Nhật ký truy cập có một dòng mở giấy tờ; lần mở vào báo cáo cuối tháng (QT-44.2, Bảng 3.3b) |
| 20 | Giả định NV012 đóng tài khoản, tạm nhận lương tiền mặt | Gửi đề nghị bỏ kèm giấy xác nhận đóng tài khoản. Kế toán trưởng duyệt | Ba ô tài khoản nhận lương của NV012 để trống.<br>Trưởng bộ phận QC nhận email bảo mật báo tài khoản nhận lương vừa được bỏ (QT-44.2, QT-44.8) |
| 21 | Giả định NV012 bị ghi nhầm ngày nghỉ việc, hồ sơ đã chuyển Đã nghỉ việc | Bấm "Sửa ngày nghỉ ghi nhầm" | Hộp Làm việc lại mở, ô Ghi nhầm ngày nghỉ việc đã chọn.<br>Lưu xong hồ sơ về Đang làm việc ngay (QT-23.4a) |
| 22 | Người nghỉ tháng 11/2026 còn được trả 3.000.000 đ lương tháng 11, trên MISA mang mã NV0019. | Trưởng bộ phận nhân sự thêm hồ sơ theo luồng người đã nghỉ trước khi dùng Finny: mã NV0019, họ tên, phòng ban, ngày nghỉ việc 30/11/2026, không nhập số CCCD. | Hồ sơ NV0019 lưu ở trạng thái Đã nghỉ việc, không nối tài khoản, không có tài khoản bị khóa, việc 00:00 không xét hồ sơ này.<br>Hiện "Đã thêm hồ sơ nhân viên NV0019".<br>Không gửi tin Lark nào (QT-43.8). |
| 25 | Hồ sơ NV0019 của người đã nghỉ trước khi dùng Finny, chưa nối tài khoản nào. | Người giữ vai trò Nhân sự mở hồ sơ NV0019 ở màn hình Nhân viên. | Dưới mục Tài khoản nhận lương hiện chữ xám "NV0019 đã nghỉ việc và không có tài khoản đăng nhập được nên không đổi được tài khoản nhận lương", không có nút đề nghị (QT-44.2 i). Không ai gửi đề nghị cho người khác.<br>Không có email bảo mật, không có thông báo kiểm soát (Bảng 3.3a), không có dòng Lưu ý "chưa có tài khoản" ở hộp xác nhận (QT-44.7b d).<br>Số liệu: 0 đề nghị, 0 email bảo mật, 0 thông báo kiểm soát. |
| 43 | Hồ sơ NV0019 của người đã nghỉ trước khi dùng Finny, không có số CCCD, có ngày làm việc lại 01/03/2027. | Tới 00:00 ngày 01/03/2027. Người giữ vai trò Nhân sự sửa hồ sơ, không nhập số CCCD, bấm "Lưu". | Hồ sơ về Đang làm việc, hết miễn số CCCD (QT-43.8 g) và hiện ở dòng "Hồ sơ thiếu số CCCD" (4.12). Lần sửa không lưu, hiện "Chưa nhập Số CCCD. Hãy nhập Số CCCD". Trước ngày 01/03/2027 hồ sơ vẫn Đã nghỉ việc và lưu không cần số CCCD. |
| 44 | Thêm hồ sơ người đã nghỉ trước khi dùng Finny: mã NV0020, họ tên, phòng ban, ngày nghỉ việc 30/11/2026, không điền số CCCD, mã số thuế, số sổ BHXH. | Bấm "Lưu". | Lưu được, bước 5d và 5g không kiểm vì không có số nào được điền. Hiện "Đã thêm hồ sơ nhân viên NV0020". |
| 45 | Như dòng 44, điền số CCCD 12345. | Bấm "Lưu". | Hiện "Số CCCD không hợp lệ. Hãy nhập đúng 12 chữ số", không lưu (5g). |
| 46 | Như dòng 44, điền số CCCD đã có ở hồ sơ NV012 của cùng pháp nhân. | Bấm "Lưu". | Hiện "Số CCCD đã có ở hồ sơ nhân viên NV012. Hãy kiểm tra lại", không lưu (5d). |
| 47 | Như dòng 44, dán vào ô Mã nhân viên chuỗi "NV 0020" (có dấu cách). | Bấm "Lưu". | Ô Mã nhân viên đánh dấu đỏ, hiện "Mã nhân viên chỉ gồm chữ không dấu, chữ số và các dấu - _ . Hãy nhập lại", không lưu (5b). |

**Bảng 4.8 Dữ liệu nhập của hồ sơ nhân viên**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Pháp nhân | Cố định theo pháp nhân đang làm việc (QT-21). | Tự điền | Có | Mindra |
| 2 | Mã nhân viên | Theo QT-21. <br>Ở hồ sơ người đã nghỉ trước 01/01/2027 chỉ nhận chữ không dấu, chữ số và các dấu - _ . không có khoảng trắng (mục 6, dòng 22 c). | Chữ, tối đa 30 ký tự | Có | NV012 |
| 3 | Họ và tên | Hồ sơ đã nối tài khoản: chỉ xem, luôn lấy từ tài khoản người dùng. <br>Hồ sơ chưa nối: người giữ vai trò Nhân sự nhập (QT-21l). | Chữ, tối đa 200 ký tự | Có | Trưởng bộ phận QC |
| 4 | Tài khoản người dùng | Chọn nếu nhân viên có tài khoản đăng nhập. <br>Theo QT-21. | Chọn từ danh sách tài khoản (QT-21k) | Không | qc@mindra.vn |
| 5 | Phòng ban | Phòng ban đang dùng, cùng pháp nhân. <br>Mỗi người có đúng một phòng ban ở mỗi pháp nhân (QT-19, QT-22). | Chọn từ **cây phòng ban** | Có | Bộ phận QC |
| 6 | Chức danh | Chức danh công việc tại pháp nhân | Chữ, tối đa 100 ký tự | Không | Trưởng bộ phận QC |
| 7 | Quản lý trực tiếp | Một nhân viên khác cùng pháp nhân (QT-22). | Chọn từ danh sách nhân viên | Không | NV001 Giám đốc Mindra |
| 8 | **Mã số thuế** cá nhân | **Dữ liệu cá nhân** (QT-21). <br>Hiện dạng che (QT-21a). | Số, 10 hoặc 12 chữ số (từ 01/07/2025 số CCCD dùng làm mã số thuế cá nhân). | Không | 8123456789 |
| 9 | Số CCCD | Dữ liệu cá nhân, theo QT-21. <br>Hiện dạng che (QT-21a). | Số, đúng 12 chữ số | Có, trừ hồ sơ ở QT-43.8 còn Đã nghỉ việc | 001190012345 |
| 10 | Số sổ BHXH | Dữ liệu cá nhân (QT-21). <br>Hiện dạng che (QT-21a). | Số, đúng 10 chữ số | Không | 0123456789 |
| 11 | Ngân hàng | Chọn từ danh mục ngân hàng. <br>Theo QT-44.1. | Chọn từ danh mục ngân hàng | Khi có số tài khoản | Vietcombank |
| 12 | Số tài khoản | Theo QT-44.1. <br>Hiện dạng che (QT-21a). <br>Dấu cách, dấu gạch tự bỏ. | Số, 6 đến 20 chữ số | Khi có ngân hàng | 0011009876543 |
| 13 | Tên chủ tài khoản | Theo QT-44.1 | Chữ, tối đa 255 ký tự | Khi có số tài khoản | TRUONG BO PHAN QC |
| 13a | Giấy tờ ngân hàng | Ảnh chụp hoặc bản quét giấy tờ ngân hàng của nhân viên, gửi kèm đề nghị nhập lần đầu (QT-44.2). | Tệp PDF hoặc ảnh, tối đa 20 MB. | Khi có số tài khoản | Giay-xac-nhan-TK-VCB.pdf |
| 14 | Lần đổi tài khoản nhận lương gần nhất. | Hệ thống ghi khi đề nghị được duyệt, chỉ xem. | Ngày giờ dd/mm/yyyy hh:mm | Tự động | 11/01/2027 10:00 |
| 15 | Ngày vào làm | Khi làm việc lại, hệ thống thay bằng ngày làm việc lại (QT-23.4). | Ngày dd/mm/yyyy | Không | 05/01/2027 |
| 16 | Ngày nghỉ việc | Ngày làm việc cuối cùng, nhập ở luồng ghi nhận nghỉ việc (QT-43). | Ngày dd/mm/yyyy | Không | 20/01/2027 |
| 16a | Ngày làm việc lại | Chỉ nhập, sửa khi hồ sơ Đã nghỉ việc, ở luồng làm việc lại. <br>Sau ngày nghỉ việc (QT-23.4). | Ngày dd/mm/yyyy | Không | 01/03/2027 |
| 17 | Trạng thái | Hệ thống tự đặt, người nhập không chọn. Hồ sơ mới lưu ở Đang làm việc, trừ hồ sơ người đã nghỉ trước 01/01/2027 lưu ở Đã nghỉ việc (QT-43.8). Chỉ hệ thống đổi theo QT-43 và QT-23.4. | Danh sách cố định | Tự động | Đang làm việc |

**Bảng 4.8b Dữ liệu của đề nghị đổi tài khoản nhận lương**

| STT | Trường dữ liệu | Mô tả | Kiểu, độ dài, định dạng | Bắt buộc | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Hồ sơ nhân viên | Hồ sơ cần đổi (QT-44.2) | Tự điền | Có | NV012 Trưởng bộ phận QC |
| 2 | Tài khoản nhận lương đang dùng | Hệ thống chụp ba thông tin lúc gửi, chỉ xem. <br>Để trống khi là đề nghị nhập lần đầu (QT-44.2). | Tự động | Tự động | Vietcombank, 0011009876543, TRUONG BO PHAN QC |
| 2a | Loại đề nghị | Nhập (lần đầu), Đổi, Bỏ (QT-44.2). | Danh sách cố định | Có | Đổi |
| 3 | Ngân hàng | Của tài khoản nhận lương mới, chọn từ danh mục ngân hàng (QT-44.1). | Chọn từ danh mục ngân hàng | Có, trừ đề nghị Bỏ | Techcombank |
| 4 | Số tài khoản | Của tài khoản nhận lương mới (QT-44.1) | Số, 6 đến 20 chữ số | Có, trừ đề nghị Bỏ | 1903456789012 |
| 5 | Tên chủ tài khoản | Của tài khoản nhận lương mới (QT-44.1) | Chữ, tối đa 255 ký tự | Có, trừ đề nghị Bỏ | TRUONG BO PHAN QC |
| 6 | Lý do đổi | Người gửi ghi, người duyệt đọc khi quyết định. | Chữ, tối đa 500 ký tự | Có | Đổi sang ngân hàng gần nhà |
| 6a | Giấy tờ ngân hàng | Ảnh chụp hoặc bản quét giấy tờ ngân hàng của nhân viên (QT-44.2). <br>Chỉ bốn người ở QT-44.2 mở được; mỗi lần mở ghi nhật ký truy cập. <br>Lưu cùng đề nghị 10 năm (QT-49). | Tệp PDF hoặc ảnh, tối đa 20 MB. | Có | Giay-xac-nhan-TK.pdf |
| 7 | Người gửi, thời điểm gửi | Người giữ vai trò Nhân sự (QT-44.2) | Người dùng; ngày giờ dd/mm/yyyy hh:mm | Tự động | Trưởng bộ phận nhân sự, 11/01/2027 09:00 |
| 7a | Vai trò duyệt | Chốt lúc gửi, không đổi về sau (QT-44.5). | Kế toán trưởng hoặc Tổng giám đốc | Tự động | Kế toán trưởng |
| 8 | Trạng thái | Chờ duyệt, Đã duyệt, Bị từ chối, Đã rút. | Danh sách cố định | Tự động | Chờ duyệt |
| 9 | Người duyệt, thời điểm quyết định | Theo QT-44.7a | Người dùng; ngày giờ dd/mm/yyyy hh:mm | Tự động | Kế toán trưởng, 11/01/2027 10:00 |
| 10 | Lý do từ chối | Bắt buộc khi từ chối | Chữ, không giới hạn | Không | |
| 11 | Thời điểm rút | Ghi khi người gửi bấm "Rút đề nghị" | Ngày giờ dd/mm/yyyy hh:mm | Tự động | |

**Biểu đồ hoạt động: Đổi tài khoản nhận lương**

```mermaid
flowchart TD
    A([Bắt đầu]) --> B[Nhân sự nhận giấy tờ ngân hàng của nhân viên, gửi đề nghị nhập, đổi hoặc bỏ kèm giấy tờ trên hồ sơ]
    B --> C{Hồ sơ là của chính người giữ vai trò Kế toán trưởng?}
    C -- Không --> D[Vai trò duyệt là Kế toán trưởng]
    C -- Có --> D2[Vai trò duyệt là Tổng giám đốc của pháp nhân]
    D --> E{Có người duyệt đang hoạt động, khác người gửi và chủ hồ sơ?}
    D2 --> E
    E -- Không --> F[Chốt vai trò duyệt là Tổng giám đốc theo QT-44.5] --> G
    E -- Có --> G[Chốt vai trò duyệt, lưu đề nghị Chờ duyệt, gửi tin Lark cho mọi người duyệt]
    G --> H{Người gửi rút trước khi có quyết định?}
    Z([Kết thúc])
    H -- Có --> I[Đề nghị Đã rút] --> Z
    H -- Không --> J{Người duyệt quyết định}
    J -- Từ chối --> K[Giữ tài khoản nhận lương đang dùng, báo người gửi kèm lý do] --> Z
    J -- Duyệt --> L[Hỏi lại mật khẩu, kiểm tài khoản đang dùng chưa đổi, chép tài khoản nhận lương mới vào hồ sơ hoặc để trống khi bỏ, báo người gửi]
    L --> M[Gửi email bảo mật cho người dùng nối với hồ sơ, số trùng hồ sơ khác thì báo ngay Tổng giám đốc] --> N[Đưa vào báo cáo ngoại lệ hằng tháng] --> Z
```

