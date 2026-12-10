# FIN-13 UC 4.13 Đối soát số dư hằng đêm và xử lý chênh lệch

> Chép từ đặc tả FIN-13 v1.9 ([tài liệu bàn giao R0](https://claude.ai/artifact/PGmuWENSWmtMtWFcVkxR88)), lấy ngày 2026-12-09. Bản gốc là artifact đó; BA cập nhật thì chép lại, không sửa tay ở đây.

### 4.13 Đối soát số dư hằng đêm và xử lý chênh lệch

| Mục | Nội dung |
| --- | --- |
| Tên use case | Đối soát số dư hằng đêm và xử lý chênh lệch |
| Mức quan trọng | Trung bình |
| Ai cần, để làm gì | Kế toán trưởng cần được báo khi số dư lệch với sổ. Sau đó Kế toán trưởng đánh dấu đã xử lý hoặc tính lại số dư từ sổ, trước khi ban lãnh đạo xem số. |
| Tác nhân | Hệ thống. Người có quyền Xem: xem kết quả. Người có **quyền Xác nhận chênh lệch** trên FIN-13 FIN_But toan va so cai: đánh dấu đã xử lý và **tính lại số dư từ sổ**. |
| Mô tả ngắn | Mỗi đêm hệ thống tính lại **số dư** từ **dòng bút toán** và so với số dư đang lưu. Có lệch thì hệ thống báo qua Lark cho người có quyền Xác nhận chênh lệch. Hệ thống cũng gửi **thông báo kiểm soát** cho Tổng giám đốc. **Kế toán trưởng** tìm nguyên nhân. Lệch do lỗi hệ thống thì Kế toán trưởng chạy tính lại số dư từ sổ, để đóng dòng lệch và khóa được kỳ. Kế toán trưởng cũng có thể ghi chú và đánh dấu đã xử lý. Dòng lệch cũng tự đóng khi lượt sau không còn lệch. |
| Điều kiện trước | Công ty đã có **bút toán** **ghi sổ**. Công ty ngừng hoạt động vẫn chạy đối soát và so mã kiểm tra hằng đêm; chỉ thao tác của người dùng bị chặn. Thao tác của người dùng cần điều kiện như 4.1. |
| Điều kiện kích hoạt | Hệ thống tự chạy mỗi đêm cho từng công ty. Hệ thống cũng chạy ngay khi người dùng bấm **khóa kỳ** ở FIN-02 FIN_Danh muc ke toan. Người dùng xem kết quả ở menu "Kế toán", mục "Đối soát số dư", hoặc mở từ đường dẫn trong thông báo Lark. |
| Quy tắc áp dụng | QT-06, QT-31, QT-36, QT-55 đến QT-58, QT-59, QT-60, QT-61, QT-67, QT-71, QT-76 |
| Kết quả | Mỗi công ty có một **lượt đối soát** cho mỗi đêm, mỗi lần bấm khóa kỳ và mỗi lần tính lại số dư từ sổ. Lượt kèm các **dòng chênh lệch** nếu có. |
| Kết quả khi không thành công | Lượt chuyển Lỗi, số dư đang lưu không đổi. Đánh dấu hoặc tính lại không thành công thì dòng chênh lệch vẫn Chưa xử lý. Người không có quyền Xem: không hiện số liệu, hiện câu ở 4.1 ngoại lệ 1a. |

**Wireframe: Lượt đối soát số dư và dòng chênh lệch**

```wireframe
<div class="wf-screen">
  <div class="wf-top">Finny · Mindra <span class="wf-right">Kế toán trưởng ▾</span></div>
  <div class="wf-main">
    <div class="wf-head"><h4>Đối soát số dư</h4><small>Lượt đối soát của Mindra</small></div>
    <div class="wf-tabs"><span class="on">Lượt đối soát</span><span>Dòng chưa xử lý</span></div>
    <div class="wf-row"><span class="wf-in date ph">Khoảng ngày</span><span class="wf-in sel">Loại lượt: Tất cả</span><span class="wf-in sel">Trạng thái: Tất cả</span><span class="wf-chk">Chỉ lượt có dòng lệch chưa xử lý</span></div>
    <table class="wf-t">
      <thead>
        <tr><th>Loại lượt <b class="wf-n">6</b></th><th>Thời điểm bắt đầu</th><th>Thời điểm kết thúc</th><th>Trạng thái</th><th>Số dòng lệch</th></tr>
      </thead>
      <tbody>
        <tr class="sel"><td>Hằng đêm</td><td>28/01/2027 23:00</td><td>28/01/2027 23:05</td><td><span class="wf-chip on">Xong</span> <b class="wf-n">4</b></td><td class="num">1</td></tr>
        <tr><td>Hằng đêm</td><td>27/01/2027 23:00</td><td>27/01/2027 23:05</td><td><span class="wf-chip on">Xong</span></td><td class="num">0</td></tr>
      </tbody>
    </table>
    <div class="wf-card">
      <h5>Dòng chênh lệch của lượt 28/01/2027 <b class="wf-n">7</b></h5>
      <table class="wf-t">
        <thead>
          <tr><th>Kỳ</th><th>Tài khoản</th><th>Đối tượng</th><th>Số dư đang lưu</th><th>Số dư tính lại</th><th>Chênh lệch</th><th>Trạng thái xử lý</th></tr>
        </thead>
        <tbody>
          <tr class="sel"><td>01/2027</td><td>331</td><td>DT00150</td><td class="num">35.400.000</td><td class="num">35.200.000</td><td class="num">200.000</td><td><span class="wf-chip warn">Chưa xử lý</span> <b class="wf-n">3</b></td></tr>
        </tbody>
      </table>
      <div class="wf-f full"><label>Ghi chú xử lý <i>*</i></label><span class="wf-in area">Số dư theo đối tượng cộng hai lần khi ghi sổ lại, các dòng bút toán đúng</span></div>
      <small>Đã tìm ra và sửa nguyên nhân bằng bút toán: bấm Đánh dấu đã xử lý. Bút toán đúng mà số dư lưu sai: bấm Tính lại số dư từ sổ.</small>
      <div class="wf-foot"><button class="wf-b">Đánh dấu đã xử lý</button> <b class="wf-n">8</b><button class="wf-b">Tính lại số dư từ sổ</button> <b class="wf-n">9</b></div>
    </div>
  </div>
</div>
<p class="wf-cap">Trạng thái: số liệu minh họa, không thuộc ví dụ ở mục 5. Lượt đêm 28/01 có 1 dòng lệch do lỗi hệ thống; Giám đốc Mindra đã nhận thông báo kiểm soát. Sáng 29/01 Kế toán trưởng mở lượt 28/01, nhập ghi chú và sắp bấm "Tính lại số dư từ sổ". Màn hình vẽ lúc trước khi tính lại: dòng lệch còn Chưa xử lý. Sau khi tính lại, danh sách có thêm một lượt loại Tính lại với 0 dòng lệch và dòng của lượt 28/01 đóng với ghi chú "Đã tính lại từ sổ".</p>
```

**Luồng chính**

1. Mỗi đêm, hoặc ngay khi có người bấm khóa kỳ ở FIN-02, hệ thống tạo cho công ty một lượt đối soát (QT-55). Lượt có loại Hằng đêm hoặc Khóa kỳ, ghi thời điểm bắt đầu, trạng thái Đang chạy.
2. Hệ thống tính lại số dư của từng **tài khoản** và từng **đối tượng** theo từng kỳ. Nguồn tính là các dòng bút toán Đã **ghi sổ** và Đã bị đảo. Hệ thống so kết quả với số dư đang lưu.
3. Mỗi số dư lệch được ghi thành một dòng chênh lệch, trạng thái Chưa xử lý (QT-56). Hệ thống tự đóng dòng Chưa xử lý của lượt trước nếu lượt này cho chênh lệch bằng 0 ở cùng kỳ, tài khoản, đối tượng (QT-58 c).
4. Hệ thống chuyển lượt sang Xong, ghi thời điểm kết thúc và số dòng lệch.
5. Nếu số dòng lệch lớn hơn 0, hệ thống gửi tin Lark cho mọi người có quyền Xác nhận chênh lệch trên FIN-13 tại công ty. Hệ thống cũng gửi thông báo kiểm soát cho Tổng giám đốc. Cả hai không kèm số tiền (QT-57, QT-71).
6. Người dùng mở "Đối soát số dư". Hệ thống hiện danh sách lượt, mới nhất ở trên. Mỗi lượt có loại lượt, thời điểm bắt đầu, thời điểm kết thúc, trạng thái, số dòng lệch. Danh sách có 50 lượt mỗi trang, lọc được theo khoảng ngày, loại lượt, trạng thái lượt, và ô chọn "Chỉ lượt có dòng lệch chưa xử lý". Thẻ "Dòng chưa xử lý" gom mọi dòng chênh lệch Chưa xử lý của công ty, sắp theo kỳ, tài khoản, đối tượng, kèm lượt phát hiện đầu tiên và lượt gần nhất. Người có quyền Xem xem được thẻ này; nút "Đánh dấu đã xử lý" và "Tính lại số dư từ sổ" vẫn theo quyền Xác nhận chênh lệch.
7. Người dùng mở một lượt. Hệ thống hiện các dòng chênh lệch gồm kỳ, tài khoản, đối tượng, số dư đang lưu, số dư tính lại, chênh lệch. Mỗi dòng có thêm trạng thái xử lý và ghi chú xử lý. Người dùng bấm vào tài khoản thì hệ thống mở **sổ cái** của tài khoản đó ở kỳ tương ứng (4.9).
8. Người có quyền Xác nhận chênh lệch trên FIN-13 tìm nguyên nhân, nhập ghi chú xử lý (bắt buộc) và bấm "Đánh dấu đã xử lý". Hệ thống chuyển dòng sang Đã xử lý và lưu ghi chú. Hệ thống ghi một dòng **nhật ký truy cập** với hành động Xác nhận chênh lệch. Hệ thống gửi thông báo kiểm soát cho Tổng giám đốc và đưa lần đánh dấu vào **báo cáo ngoại lệ hằng tháng** (QT-58 a, QT-60, QT-71). Dưới hai nút có dòng hướng dẫn "Đã tìm ra và sửa nguyên nhân bằng bút toán: bấm Đánh dấu đã xử lý. Bút toán đúng mà số dư lưu sai: bấm Tính lại số dư từ sổ". Cả hai là nút phụ.

**Luồng tính lại số dư từ sổ**

9. Lệch do lỗi hệ thống nghĩa là các dòng bút toán đúng, còn số dư đang lưu sai. Khi đó người có quyền Xác nhận chênh lệch nhập ghi chú nguyên nhân và bấm "Tính lại số dư từ sổ".
10. Hệ thống hỏi xác nhận "Số dư đang lưu của Mindra ở mọi kỳ, kể cả kỳ đã khóa, sẽ được tính lại từ các dòng bút toán. Không bút toán nào bị sửa". Người dùng bấm "Tính lại".
11. Hệ thống kiểm tra QT-76 b. Hệ thống tính lại số dư tài khoản và **số dư theo đối tượng** của mọi kỳ, kể cả kỳ đã khóa, mà không **mở lại kỳ**. Hệ thống chạy một lượt loại Tính lại. Hệ thống đóng các dòng chênh lệch Chưa xử lý với ghi chú "Đã tính lại từ sổ" (QT-58 b, QT-76).
12. Hệ thống ghi nhật ký truy cập kèm số dư trước và sau, và gửi thông báo kiểm soát cho Tổng giám đốc. Hệ thống đưa lần tính lại vào báo cáo ngoại lệ hằng tháng. Màn hình hiện "Đã tính lại số dư từ sổ của Mindra, còn 0 dòng lệch" (QT-60, QT-71). Nếu kỳ bị chặn khóa vì dòng lệch, người dùng bấm khóa kỳ lại ở FIN-02 (QT-67 c).

**Luồng ngoại lệ**

1. 2a. Lỗi giữa chừng: lượt chuyển sang Lỗi, ghi thời điểm kết thúc. Người giữ vai trò Quản trị tại Hoàn Long nhận tin "Finny: việc chạy nền bị hỏng" (FIN-01 Bảng 3.3c), chỉ nêu tên việc, công ty và giờ. Kế toán trưởng của công ty nhận tin Lark nhóm Việc cần xử lý. Đêm sau hệ thống chạy lượt mới. Lần so mã kiểm tra hằng đêm không chạy xong cũng báo như vậy (QT-31 f). Tin không có số liệu (QT-59 c).
2. 4a. Không có số dư lệch: lượt Xong với 0 dòng lệch, hệ thống không gửi thông báo.
3. 5a. Gửi tin về dòng lệch: Quản trị viên không nhận tin này (QT-57, QT-59).
4. 7a. Người dùng không có quyền Xác nhận chênh lệch trên FIN-13: hệ thống chỉ cho xem. Người đó không có nút "Đánh dấu đã xử lý" và nút "Tính lại số dư từ sổ", kể cả khi có quyền **Ghi sổ**. Ví dụ: người chỉ giữ **vai trò** Kế toán; Giám đốc Mindra (vai trò Tổng giám đốc). Người này không thấy ô nhập "Ghi chú xử lý"; ghi chú đã lưu vẫn hiện ở cột ghi chú của dòng.
5. 8a. Thiếu ghi chú xử lý: hệ thống không đánh dấu, hiện "Chưa có ghi chú xử lý. Hãy nhập nguyên nhân và cách xử lý" (QT-58).
6. 8b. Dòng đã đánh dấu tay mà số dư vẫn lệch ở lượt sau: lượt sau ghi dòng chênh lệch mới. Dòng của lượt cũ giữ nguyên để tra cứu (QT-58).
7. 8c. Lượt Khóa kỳ có dòng lệch hoặc chưa Xong: hệ thống chưa cho **khóa kỳ** ở FIN-02 (QT-67 c). Dòng lệch được tính ở kỳ đang khóa hoặc kỳ trước. Đánh dấu tay không gỡ được chặn này, vì lượt khóa kỳ sau vẫn lệch. Lệch do lỗi hệ thống thì người dùng chạy luồng tính lại số dư từ sổ rồi khóa lại.
8. 9a. Thiếu ghi chú: hệ thống xử lý như 8a.
9. 11a. Công ty có sự cố sửa dữ liệu đang mở (so mã kiểm tra thấy lệch mã hoặc nhảy số, QT-31 f): hệ thống không tính lại. Màn hình hiện "Sổ của Mindra đang lệch mã kiểm tra ở kỳ 01/2027. Hãy xử lý sự cố ở Quản trị › Sự cố sửa dữ liệu trước khi tính lại số dư". Hệ thống chỉ tính lại khi sự cố đã được giải quyết theo FIN-21 QT-33.1 (QT-76 b).
10. 11b. Lỗi giữa chừng khi tính lại: số dư đang lưu không đổi, lượt Tính lại chuyển Lỗi. Dòng chênh lệch vẫn Chưa xử lý. Màn hình hiện "Chưa tính lại được số dư, số dư đang lưu không đổi. Hãy thử lại sau ít phút".
11. 12a. Lượt Tính lại vẫn có dòng lệch: các dòng mới ở trạng thái Chưa xử lý. Màn hình hiện "Đã tính lại nhưng vẫn còn 1 dòng lệch. Lệch không do số dư đang lưu. Hãy gửi mã lượt cho đội phát triển kiểm tra".

**Kiểm thêm khi nghiệm thu**

Mỗi dòng luồng ngoại lệ ở trên là một lần kiểm; câu báo phải đúng từng chữ. Bảng dưới chỉ ghi những lần kiểm còn thiếu.

| # | Tình huống | Làm gì | Kết quả đúng |
| --- | --- | --- | --- |
| 1 | Một lượt đối soát của Mindra có dòng chênh lệch. | Kế toán trưởng mở lượt. | Không có nút sửa số liệu, xóa lượt hay xóa dòng chênh lệch (QT-58). |
| 2 | Quản trị viên chỉ giữ vai trò Quản trị. | Mở mục "Đối soát số dư" của Mindra. | Hiện "Vai trò Quản trị không xem, không sửa số liệu kế toán", không hiện số liệu, ghi nhật ký Bị từ chối (QT-59 b, mục 2.1). |
| 3 | Mindra có sự cố sửa dữ liệu đang mở. | Kế toán trưởng bấm khóa kỳ 02/2027 ở FIN-02 FIN_Danh muc ke toan. | Kỳ chưa khóa được cho tới khi sự cố được giải quyết (QT-31 f). QC kiểm thử dòng này cùng FIN-21 FIN_Nhat ky va kiem toan. |
| 4 | So mã kiểm tra hằng đêm thấy mã của một bút toán Đã ghi sổ của Mindra khác mã đang lưu. | Việc chạy hằng đêm xong. | Giám đốc Mindra nhận thông báo kiểm soát kèm số bút toán và kỳ bị lệch.<br>Kế toán trưởng nhận tin Lark có đường dẫn tới sự cố. Quản trị viên nhận tin Lark chỉ nêu công ty Mindra, kỳ, loại kiểm và khoảng giờ, không có số bút toán hay số liệu (QT-31 f). |
| 5 | Mindra có BT-2027-00031 và BT-2027-00033 nhưng không có BT-2027-00032. | Việc chạy hằng đêm xong. | Giám đốc Mindra, Kế toán trưởng và quản trị viên nhận tin như dòng 4 (QT-31 f). Đêm sau vẫn thiếu số thì không mở sự cố mới, không gửi lại tin. |
| 6 | Giả định Mindra đang ngừng hoạt động. | Tới 23:00. | Lượt đối soát và so mã kiểm tra hằng đêm của Mindra vẫn chạy (Điều kiện trước). |
| 7 | Lượt đối soát hằng đêm của Mindra bị Lỗi giữa chừng. | Việc chạy hằng đêm kết thúc. | Quản trị viên nhận tin "Finny: việc chạy nền bị hỏng"; Kế toán trưởng nhận tin Lark; không tin nào có số liệu (ngoại lệ 2a). |

**Bảng 4.13 Dữ liệu xử lý chênh lệch**

| STT | Trường dữ liệu | Mô tả | Bắt buộc | Kiểu, độ dài, định dạng | Ví dụ |
| ---: | --- | --- | --- | --- | --- |
| 1 | Đã xử lý | Đánh dấu khi đã tìm ra nguyên nhân và số dư đã đúng | Có | Có hoặc không | Có |
| 2 | Ghi chú xử lý | Nguyên nhân lệch và cách đã xử lý. Với tính lại số dư từ sổ, ghi chú là nguyên nhân lỗi hệ thống. | Có | Văn bản | **Số dư theo đối tượng** cộng hai lần khi ghi sổ lại, các dòng bút toán đúng |
| 3 | Loại lượt | Hằng đêm, Khóa kỳ, Tính lại; hệ thống tự ghi | Có | Danh sách cố định | Tính lại |

**Biểu đồ hoạt động: Đối soát số dư và tính lại số dư từ sổ**

```mermaid
flowchart TD
    A([Mỗi đêm hoặc khi bấm khóa kỳ]) --> B[Tạo lượt đối soát cho pháp nhân]
    B --> C[Tính lại số dư từ dòng bút toán, so với số đang lưu]
    C --> D{Chạy xong không lỗi?}
    D -- Không --> E[Lượt chuyển sang Lỗi, báo quản trị viên và Kế toán trưởng] --> Z([Kết thúc])
    D -- Có --> F{Có số dư lệch?}
    F -- Không --> G[Lượt Xong, 0 dòng lệch] --> Z
    F -- Có --> H[Ghi từng dòng chênh lệch, lượt Xong]
    H --> I[Gửi tin Lark và thông báo kiểm soát, không kèm số tiền]
    I --> J{Lệch do lỗi hệ thống?}
    J -- Không --> K[Ghi chú, đánh dấu đã xử lý] --> Z
    J -- Có --> L{Pháp nhân không có sự cố sửa dữ liệu đang mở?}
    L -- Không --> M[Không tính lại, xử lý lệch mã kiểm tra trước] --> Z
    L -- Có --> N[Tính lại số dư mọi kỳ, kể cả kỳ đã khóa, chạy lượt Tính lại, đóng dòng lệch]
    N --> O[Ghi nhật ký, gửi thông báo kiểm soát] --> Z
```

