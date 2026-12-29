# Plan: Khai báo pháp nhân và phòng ban

Thứ tự: phần dùng chung trước (việc 1 đến 5), rồi pháp nhân, phòng ban, test e2e, frontend. Việc phụ thuộc điểm chủ dự án chưa trả lời (nơi lưu tệp, loại ảnh, quyền tải xuống, xử lý khi nơi lưu hỏng; cột Tỷ lệ sở hữu) dồn xuống cuối, đánh dấu "chờ quyết". Phần màn hình không có design không có việc nào (mục "Chờ design"). Test e2e được viết ở từng việc nhưng không chạy trong `/work`; chủ dự án chạy sau. Cổng chất lượng là unit test, lint, type-check, build.

| # | Việc | TC | File |
| - | ---- | -- | ---- |
| 1 | Dùng chung: kiểu dữ liệu của danh sách, chi tiết, biểu mẫu pháp nhân và phòng ban, tệp căn cứ, dòng lịch sử; mã lỗi mới cho từng câu báo 4a đến 4d, S1b đến S1f, N1a đến N3b, 3a đến 3d, 5a, 5b, 6a; hằng số loại và cỡ tệp theo đề xuất | — | `packages/shared/src/company.ts`, `department.ts`, `record-history.ts` mới, `api-error.ts`, `index.ts` |
| 2 | Hai quy tắc truy cập: "giữ vai trò Quản trị tại Hoàn Long, làm việc ở đâu cũng được" (QT-32) cho việc ghi pháp nhân; khóa theo người của QT-31.6 cho việc ghi ở hàng FIN-01-HR; từ chối có dòng nhật ký | R01, R32, R33, R38, R39 | `common/decorators/*` mới, `modules/auth/guards/access.guard.ts`, `modules/access-control/permissions.service.ts` |
| 3 | Kết thúc mọi phiên đang làm việc ở một pháp nhân, lý do `COMPANY_DEACTIVATED`, trả về số phiên | H16, E17 | `modules/sessions/sessions.service.ts` |
| 4 | Đọc nhật ký theo một bản ghi, lọc khoảng ngày, để hiện Lịch sử thay đổi (pháp nhân kèm tệp căn cứ; phòng ban) | H28, H29 | `modules/audit-log/record-history.service.ts` mới |
| 5 | Mẫu thông báo kiểm soát mới (gán Quản trị cho người tạo, đánh dấu Được kiêm nhiệm, đổi kế toán trưởng hoặc người đại diện, ngừng, hoạt động lại, đặt, đổi, bỏ trưởng phòng) và người nhận: thêm Kế toán trưởng của pháp nhân, lùi theo FIN-04 QT-35 b | H05, H10, H17, H22, H24, E19, R36 | `modules/notifications/notification-kinds.ts`, `notification-templates.ts`, `control-recipients.service.ts`, `notification-recipients.rules.ts` |
| 6 | Pháp nhân: danh sách có lọc trạng thái, chi tiết kèm danh sách tệp căn cứ (đọc từ database) và cờ "người xem được ghi"; không có route xóa pháp nhân hay tệp | H01 đến H03, R02, R18 | `modules/companies/*` mới (`companies.controller.ts`, `company-directory.service.ts`, `company.view.ts`), `app.module.ts` |
| 7 | Thêm pháp nhân không kèm tệp: kiểm 4a đến 4d, đánh dấu mà không có tệp thì từ chối S1f, tạo cùng vai trò Quản trị của người tạo trong một giao dịch, không kết thúc phiên | H04, H05, H07, E01, E02, E11, E12, R03 đến R06, R08, R09, R14 (phần không có tệp), R17 | `modules/companies/company-writes.service.ts`, `company.rules.ts`, `dto/*` |
| 8 | Sửa pháp nhân: công ty mẹ không vòng, Hoàn Long không có công ty mẹ, kế toán trưởng và người đại diện, danh sách chọn người, bật và tắt Được kiêm nhiệm theo tệp đã có trong database (S1c, S1f) | H09, H10, H14, E03, E11, E14 đến E16, R05, R07, R08, R10 đến R13, R16, R17, R20 | `company-writes.service.ts`, `company.rules.ts` |
| 9 | Ngừng hoạt động và hoạt động lại: xem trước số phiên, kiểm N1a, N1b, N1c, N3a, N3b ngay lúc ghi, kết thúc phiên, thông báo | H15 đến H19, E04 đến E06, E17, E18, R19 đến R23, R36 | `modules/companies/company-status.service.ts` |
| 10 | Phòng ban: cây theo pháp nhân đang làm việc, số nhân viên đang làm việc, danh sách chọn trưởng phòng kèm cờ "đang giữ vai trò Quản lý" | H20, E16, E23, E24, R02 | `modules/departments/*` mới (`departments.controller.ts`, `department-tree.service.ts`) |
| 11 | Thêm, sửa phòng ban: 3a đến 3e, chỉ kiểm ô vừa đổi, thông báo trưởng phòng | H21 đến H25, H30, E07, E08, E20 đến E22, R24 đến R28, R34 | `modules/departments/department-writes.service.ts`, `department.rules.ts`, `dto/*` |
| 12 | Ngừng dùng, dùng lại, xóa phòng ban; chặn ghi khi chỉ có quyền Xem hoặc pháp nhân đang ngừng | H26, H27, E09, R29 đến R32, R35 | `department-writes.service.ts`, `departments.controller.ts` |
| 13 | Test e2e cho các quy tắc dựa vào database (viết, không chạy) | E01 đến E09 | `finny_be/test/companies.e2e-spec.ts`, `departments.e2e-spec.ts`, `test/support/*` |
| 14 | Frontend pháp nhân: đường dẫn, trang danh sách (chỉ các cột chung của hai bộ khung), trang chi tiết (thẻ Thông tin chung, bảng Tệp căn cứ, tên hai tab, nút Sửa, Ngừng hoạt động theo quyền (nút Tải tệp căn cứ và tab Lịch sử thay đổi: xem B3, B5) và trạng thái, không có nút gỡ, xóa) | H01, H03, H11 (bảng tệp), H18, H19 (nút hiện lại), R01, R13, R18, R20, R38, R39 | `finny_fe/src/features/company/*` mới, `pages/companies-page.tsx`, `company-detail-page.tsx`, `constants/paths.ts`, `router.tsx`, locale `company.json` |
| 15 | Frontend pháp nhân: hộp Thêm (các trường Figma vẽ, câu 4a, 4b về mã, 4d, ô đánh dấu, ô tệp trống và câu S1f), hộp Sửa (câu S1b, ô đánh dấu, khối tệp đang dùng, người đang đứng tên đã bị khóa), hộp Ngừng hoạt động (số phiên, không có khối cảnh báo kỳ) | H04, H09, H13 (hộp Sửa), H14, H15, E11, E14 đến E16, R03, R04, R09, R10, R14 (ô trống) | `features/company/components/*`, `schemas.ts` |
| 16 | Frontend phòng ban: trang cây có nhãn Đang dùng, Ngừng dùng, hộp Thêm với câu 3b, hộp Sửa với lưu ý 3e, nút Ngừng dùng, hộp Xóa, hộp Lịch sử thay đổi, nút ghi ẩn khi không được ghi | H20 đến H28, H30, E16, E23, E24, R25, R27, R32, R33, R35 | `finny_fe/src/features/department/*` mới, `pages/departments-page.tsx`, locale `department.json` |
| 17 | Thanh tab Quản trị (chỉ tab của màn hình đã có, theo quyền Xem) trên ba trang Người dùng, Pháp nhân, Phòng ban; hai ô mới trên trang Hệ thống | H31, R02 | `features/access/components/*`, `constants/system-tiles.ts`, `pages/users-page.tsx`, locale `common.json` |
| 18 | Việc US-06 để lại: liên kết tới pháp nhân và phòng ban ở các dòng "đang đứng tên" | H32 | `features/user/format.ts`, `features/user/components/*` |
| 19 | (chờ quyết: nơi lưu, loại ảnh, quyền tải xuống, xử lý khi hỏng) Lưu tệp: lớp lưu tệp, tải lên có kiểm loại theo nội dung và cỡ theo QT-36c b, tải xuống qua route có kiểm quyền; biến môi trường mới; migration thêm cột loại nội dung | E13, R02 (tải tệp), R15, R37 | `finny_be/src/modules/files/*` mới, `config/env.schema.ts`, `.env.example`, `docker-compose*.yml`, `prisma/migrations/*` |
| 20 | (chờ quyết, như việc 19) Tệp căn cứ: tải tệp ở trang chi tiết qua API, tải xuống, thêm pháp nhân kèm tệp (ghi tệp trước, database sau), dòng lịch sử của lần tải; test e2e hai tệp cùng lúc | H08, H11 đến H13, H29 (dòng tải tệp), E10, E13, R13 (tải tệp), R14 (tệp sai), R15, R37 | `modules/companies/company-evidence.service.ts`, `companies.controller.ts`, `company-writes.service.ts`, `test/companies.e2e-spec.ts` |
| 21 | (chờ quyết, như việc 19) Frontend: hộp Thêm gửi kèm tệp đã chọn (ô đã chọn tệp: B8) | H08 | `features/company/api.ts`, `components/*` |
| 22 | (chờ quyết, như việc 19) Tài liệu: biến môi trường, nơi lưu tệp, sao lưu tệp | — | `finny_be/README.md`, `docs/operations.md` |
| 23 | (B10, một phần đã quyết) Cột Tỷ lệ sở hữu ở danh sách pháp nhân: đã dựng theo khung 736:265657 (chủ dự án chọn cột, 2026-12-10). Còn chờ quyết: tiêu đề thẻ kèm dòng đếm "N pháp nhân" (danh sách pháp nhân, cây phòng ban), chưa làm | H01, H20 (phần B10) | `features/company/components/company-table.tsx`; dòng đếm: `features/company/components/*`, `features/department/components/*` |

## Quyết định kỹ thuật

Cần chủ dự án quyết (đặc tả không nói); việc 19 đến 22 đi theo đề xuất, đổi thì chỉ sửa các việc đó và hằng số ở việc 1:

- **Nơi lưu tệp căn cứ.** Đặc tả chỉ ghi giữ 10 năm (QT-36c f, QT-49). Đề xuất: thư mục trên ổ đĩa gắn vào container backend (volume riêng, đường dẫn lấy từ biến môi trường), tên tệp trên đĩa do hệ thống sinh; viết sau một lớp lưu tệp để sau này đổi sang kho đối tượng mà không sửa phần pháp nhân. Chưa quyết: ổ đĩa hay kho đối tượng, và ai sao lưu thư mục này.
- **Loại tệp và cỡ.** Đặc tả đã cho: "PDF hoặc ảnh, tối đa 20 MB" (QT-36c b, Bảng 4.6 dòng 6a). Đặc tả không nói "ảnh" gồm định dạng nào. Đề xuất: PDF, JPEG, PNG; kiểm theo nội dung tệp, không chỉ theo đuôi.
- **Quyền tải xuống.** Đặc tả đã cho: người có quyền Xem trên FIN-01 mở và tải được (QT-36c f). Đặc tả không nói cách cấp. Đề xuất: tệp chỉ ra qua route của backend, kiểm phiên và ô Xem FIN-01 ở mỗi lần tải; không có đường dẫn công khai hay đường dẫn có hạn.
- **Nơi lưu tệp hỏng khi thêm pháp nhân có đánh dấu.** Đặc tả không nói. Đề xuất: ghi tệp trước, ghi database sau; database lỗi thì xóa tệp vừa ghi; tệp không ghi được thì không tạo pháp nhân (R37).
- **Bảng tệp căn cứ thiếu cột loại tệp.** Đề xuất: migration chỉ thêm một cột loại nội dung để trả đúng kiểu khi mở tệp.

Đã chọn trong phạm vi story:

- **Quy tắc QT-32 không dùng ô Tạo, Sửa, Xóa tại pháp nhân đang làm việc**: route ghi pháp nhân cần ô Xem FIN-01 tại pháp nhân đang làm việc, vai trò Quản trị của người gọi tại pháp nhân gốc (pháp nhân duy nhất không có công ty mẹ), và ô của việc đó ở hàng FIN-01 (Tạo: thêm; Sửa: sửa; Xóa: ngừng hoạt động, hoạt động lại; UC 4.6 Tác nhân) qua vai trò giữ tại pháp nhân gốc; không so `x-company-id` với pháp nhân bị sửa. Từ chối ghi dòng Bị từ chối với mã ô được hỏi: lý do Khóa cứng khi không giữ vai trò Quản trị ở pháp nhân nào (Bảng 3.1a dòng 4: không đổi ma trận nào cho qua được), Thiếu quyền khi ô bị tắt (QT-40 b). Các nút ghi ẩn theo cùng quy tắc.
- **Lý do từ chối QT-32 theo vai trò Quản trị ở nơi khác**: người giữ vai trò Quản trị ở pháp nhân khác (ví dụ chỉ ở Mindra) mà không giữ ở pháp nhân gốc bị ghi Thiếu quyền, không phải Khóa cứng, vì gán thêm vai trò Quản trị tại Hoàn Long là cho qua được (QT-34 h).
- **Thêm pháp nhân, ngừng hoạt động, hoạt động lại, đổi công ty mẹ, ngừng dùng và xóa phòng ban chạy trong giao dịch tuần tự hóa**: các điều kiện N1c, N3a, N3b, không vòng, QT-20 được đọc và ghi trong cùng giao dịch. Mã và mã số thuế trùng do chỉ mục duy nhất quyết định.
- **Gán vai trò Quản trị cho người tạo ghi thẳng trong giao dịch tạo pháp nhân**, không qua đường gán vai trò chung (US-08 chưa có) và không kết thúc phiên (QT-07 e).
- **API tải tệp căn cứ nhận tệp cả khi pháp nhân chưa đánh dấu**: theo khung 736:265657, tệp tải ở trang chi tiết rồi mới bật đánh dấu ở hộp Sửa; S1f ở hộp Sửa kiểm "đã có ít nhất một tệp".
- **Lưu ý 3e tính ở frontend** từ cờ "đang giữ vai trò Quản lý" của danh sách chọn trưởng phòng, vì Figma hiện lưu ý trước khi lưu.
- **Ô Đồng tiền hạch toán ở hộp Sửa** là ô chỉ xem hiện VND như hộp Thêm (chủ dự án quyết 2026-12-10, xem cuối file); body của PATCH không có đồng tiền, máy chủ không nhận trường này (QT-14).
- **Thông báo kiểm soát chỉ gửi email**, như US-04 và US-06.

## Chờ design (không làm ở story này)

Chủ dự án chốt 2026-12-10: phần không có design để trống, không dựng thay. Các phần dưới vắng mặt hẳn trên màn hình; backend vẫn có (việc trong ngoặc).

- Bộ lọc theo trạng thái ở danh sách pháp nhân (API: việc 6).
- Nút và hộp xác nhận Hoạt động lại, câu từ chối N3a, N3b, câu báo thành công (API: việc 9). Câu chữ hộp xác nhận không cần chốt nữa.
- Dòng nhắc "chưa có kế toán trưởng" trên trang chi tiết (H06, BYPASS).
- Giá trị cột Được kiêm nhiệm khi không đánh dấu: ô để trống.
- Khối tệp ở hộp Sửa khi pháp nhân chưa có tệp nào: không hiện khối.
- Dòng chữ khi bảng Tệp căn cứ hoặc cây phòng ban trống: bảng không có dòng.
- Nút Dùng lại của phòng ban, câu từ chối 5b (API: việc 12).
- Chữ xám 6b ở trang Phòng ban khi chỉ có quyền Xem (nút ghi vẫn ẩn).
- Lưu ý 3e trong hộp Thêm phòng ban.
- Bộ lọc khoảng ngày của Lịch sử thay đổi (API: việc 4).
- Bố cục tablet, mobile, nền tối của các khung ngoài "Pháp nhân, sửa" và "Phòng ban, thêm": dùng cách co sẵn có của khung, không thiết kế riêng.

Cập nhật 2026-12-17: Figma đã vẽ phần lớn danh sách trên (khung 822 đến 824). Những gì đã dựng và những gì còn thiếu ghi ở câu hỏi 1 của story, mục "Bổ sung design ngày 2026-12-17".

## Bị chặn, cần chủ dự án quyết

Bỏ trống thì một luồng đã vẽ bị gãy. Story dựng luồng tới đúng chỗ thiếu rồi dừng; chưa có việc nào cho các điểm này. Chi tiết và hậu quả ở câu hỏi 1 của story.

| Mã | Chỗ thiếu | Dựng tới đâu | Nếu để trống |
| --- | --- | --- | --- |
| B1 | Câu báo lỗi chưa vẽ (4b mã số thuế, 4c, lỗi ở hộp Sửa trừ S1b, N1a, N1c, 3a, 3c, 3d, 5a, 6a, thiếu quyền, dữ liệu đã đổi, lỗi hệ thống) | Máy chủ trả mã lỗi (việc 7 đến 12); hộp thoại giữ nguyên | Màn hình không báo gì, người dùng không biết vì sao không lưu |
| B2 | Câu báo thành công | Hộp thoại đóng, dữ liệu tải lại (việc 15, 16) | Không có xác nhận; người tạo pháp nhân không biết mình được gán Quản trị |
| B3 | Hộp Tải tệp căn cứ | Code hiện tại: nút "Tải tệp căn cứ" **không** hiện trên trang chi tiết (dù backend trả `canUploadEvidence`); API tải lên chưa có (việc 20). Chờ chủ dự án xác nhận | Nút không dẫn tới đâu; không gắn thêm tệp, không bật được Được kiêm nhiệm cho pháp nhân chưa có tệp |
| B4 | Menu của nút Mở | Code hiện tại: nút "Mở" và cột chứa nó **không** hiện ở bảng Tệp căn cứ; API tải xuống chưa có (việc 20). Chờ chủ dự án xác nhận | Không xem, không tải xuống được tệp trên màn hình |
| B5 | Nội dung tab Lịch sử thay đổi của pháp nhân | Code hiện tại: trang chi tiết chỉ hiện tab "Thông tin chung", không có tab Lịch sử thay đổi; API có (việc 4). Chờ chủ dự án xác nhận | Bấm tab ra trang trống |
| B6 | Nhãn Ngừng hoạt động của pháp nhân | Nút ghi ẩn (việc 14) | Màn hình không thể hiện trạng thái mới; câu "bấm Hoạt động lại ở trang này" của hộp Ngừng hoạt động trỏ tới nút chưa có |
| B7 | Hộp Sửa của Hoàn Long | Máy chủ từ chối công ty mẹ cho Hoàn Long (việc 8) | Hộp Sửa của Hoàn Long không lưu được hoặc hiện ô bắt buộc sai |
| B8 | Ô Tệp căn cứ đã chọn tệp ở hộp Thêm | Ô trống, ô lỗi (việc 15) | Không thấy, không đổi được tệp vừa chọn |
| B9 | Trang Phòng ban khi chưa chọn dòng; nút Ngừng dùng khi dòng đã Ngừng dùng | Cây và các nút (việc 16). Code hiện tại: nút "Ngừng dùng" **ẩn** ở dòng đã Ngừng dùng. Chờ chủ dự án xác nhận | Bốn nút không có đối tượng; bấm Ngừng dùng ở dòng đã ngừng không có gì xảy ra |
| B10 | Tiêu đề thẻ kèm dòng đếm "N pháp nhân" (736 và 739 lệch nhau) | Cột Tỷ lệ sở hữu đã dựng ở danh sách pháp nhân (chủ dự án chọn cột, 2026-12-10; việc 14, 23). Còn chờ quyết: tiêu đề thẻ kèm dòng đếm, chưa dựng | Không có dòng đếm số pháp nhân, số phòng ban |

## Lệch đặc tả, chưa làm

Lệch đặc tả vì theo Figma (chủ dự án đã xác nhận 2026-12-10, ghi lại để đối chiếu):

- Thêm, sửa pháp nhân là hộp thoại trên danh sách; đặc tả vẽ trang biểu mẫu, sửa mở từ trang chi tiết.
- **Hộp Thêm không có Địa chỉ, Kế toán trưởng, Người đại diện theo pháp luật** (Bảng 4.6 có); ba trường này chỉ nhập được ở hộp Sửa. Chế độ kế toán chỉ là dòng chữ phụ.
- Cột Được kiêm nhiệm hiện "Có"; đặc tả v2.29 (B4-12) ghi số người đang kiêm nhiệm.
- Được kiêm nhiệm bật ở hộp Sửa, tệp tải ở trang chi tiết; đặc tả S1f đòi tệp ngay lúc lưu và Bảng 3.8 chỉ hiện nút Tải tệp căn cứ khi đã đánh dấu.
- Hộp Ngừng hoạt động có thêm hai câu của Figma; nút "Mở" là nút xổ xuống; lưu ý 3e hiện trước khi lưu kèm "Vẫn lưu được."; chữ gợi ý và tiêu đề chi tiết theo Figma.
- "Mở phòng ban" của US-06: không tìm thấy nút hay câu nào tên như vậy trong đặc tả và code; việc 18 hiểu là liên kết phòng ban ở dòng "đang là trưởng phòng" mở trang Phòng ban với dòng đó được chọn.

Chưa làm:

- Dòng "còn kỳ kế toán chưa khóa" ở hộp Ngừng hoạt động (Figma có vẽ) và câu vướng nguồn tiền của S1c: chờ FIN-02.
- Tin Lark; báo cáo cuối tháng (Bảng 3.3b); dòng cần chú ý của 4.12 về tệp căn cứ.
- Điều kiện "có chứng từ ghi phòng ban" của QT-20: chưa có chứng từ.
- Kiểm thêm 2 của 4.6 (báo cáo cuối tháng của pháp nhân đang ngừng): thuộc FIN-21.
- Gán vai trò Kế toán trưởng, Tổng giám đốc cho pháp nhân mới: US-08 và lệnh QT-48. Tới khi đó, pháp nhân mới chưa chọn được kế toán trưởng trên màn hình.

## Chủ dự án đã quyết (2026-12-10)

- **Nơi lưu tệp căn cứ:** chưa làm ở story này. Các bước 19 đến 22 (lưu, tải lên, tải xuống tệp) để sau; thêm pháp nhân có tích "Được kiêm nhiệm" bị từ chối với câu S1f cho tới lúc đó.
- **Loại tệp:** PDF, JPEG, PNG, tối đa 20 MB, kiểm theo nội dung tệp chứ không chỉ theo đuôi. Áp dụng khi làm các bước 19 đến 22.
- **Tải xuống:** chỉ qua một route của backend, mỗi lần kiểm phiên và quyền Xem FIN-01; không có đường dẫn công khai hay đường dẫn hết hạn.
- **Lưu tệp lỗi khi thêm pháp nhân có bật cờ:** không ghi được tệp thì không tạo pháp nhân.
- **Hộp xác nhận "Hoạt động lại":** Figma chưa vẽ, nên không làm (thuộc danh sách chờ design); route ở backend vẫn có.
- **Cột "Tỷ lệ sở hữu" (B10):** hiển thị trên danh sách pháp nhân, theo khung "Pháp nhân — sửa" (736:265657). Thẻ tiêu đề kèm số đếm "N pháp nhân" của khung Thêm chưa quyết, chưa làm.
- **Đồng tiền hạch toán:** không sửa được, ở cả hộp Thêm lẫn hộp Sửa (đặc tả S1a, dòng mô tả của hộp Thêm). Ô chọn sửa được trong khung "Pháp nhân — sửa" là vẽ lệch; hộp Sửa hiện ô chỉ xem như hộp Thêm.

## TASK-1358: lịch sử thay đổi dùng bảng chung

BA trả lời issue #129 ở finny-tai-lieu-ba (25/12/2026): cả năm màn Lịch sử thay đổi hiện 20 mốc mới nhất rồi nút "Xem thêm", không chia trang 50 dòng, không phải chờ Figma. Case H33 đến H35, E25 đến E28, R40, R41.

- Tab của pháp nhân và hộp của phòng ban dùng `RecordHistoryPanel` của `features/record-history` như người dùng, vai trò (US-06, US-08): hai ô ngày, bảng năm cột, hai câu trống, câu khoảng ngày ngược và ngày sai, khung lỗi có nút Tải lại, `limit` 20 và `upTo` từ trang hai. Phần riêng của màn chỉ còn cách viết một dòng (`features/company/history-format.ts`, `features/department/history-format.ts`).
- `RecordHistoryPanel` nhận thêm `title` (đặt bảng trong thẻ có tiêu đề, khung 823:12096) và `formatNote` (chữ đếm số mốc). Pháp nhân giữ dòng "Mới nhất ở trên · N mốc trong khoảng ngày đã chọn"; hộp phòng ban giữ dòng phụ "Mới nhất ở trên" của khung 824:15244 nên không hiện thêm số mốc.
- Backend không đổi: route đã nhận `page`, `limit`, `upTo`. Thêm test e2e đọc 45 mốc trong lúc có người sửa (`test/support/history.ts`).

## 19 bug QC ngày 29/12/2026 (TASK-1436 đến TASK-1454)

Không migration. TEST đang có cả mã "HL" và "hl", nên so trùng mã pháp nhân kiểm trong giao dịch serializable, không thêm ràng buộc vào cơ sở dữ liệu. Route mới: `POST /departments/:id/deactivate/checks`. `POST /companies/:id/reactivate` chạy được khi pháp nhân đang làm việc ngừng hoạt động (QT-16.2 a, QT-32 b); mọi việc ghi khác vẫn bị chặn.

Deploy: backend và frontend lên trong cùng một lượt. Giao diện mới gặp backend cũ thì bấm Ngừng dùng phòng ban báo lỗi chung và không đổi gì, cho tới khi backend mới chạy; các màn khác dùng được bình thường.

### Bảng ảnh hưởng

| Phần bị chạm | Vì sao | Case hoặc bộ đã chạy lại |
| --- | --- | --- |
| Gán, gỡ vai trò (US-08) | Ô Kế toán trưởng đọc vai trò tại pháp nhân | H43 |
| Phiên và thanh trên cùng (US-03) | Hoạt động lại từ trong pháp nhân thì đọc lại phiên | H42 |
| Các route ghi khác khi pháp nhân ngừng hoạt động | Mở riêng một route trong guard chung | H18, R54 |
| Kỳ kế toán (FIN-02) | Hộp ngừng hoạt động đọc trạng thái kỳ, không ghi | H41 |
| Lệnh cài đặt ban đầu, nguồn tiền | Cùng tạo, sửa pháp nhân | `setup.e2e-spec.ts`, `cash-sources.e2e-spec.ts`, `user-history.e2e-spec.ts` |
| Thêm, sửa hồ sơ nhân viên (UC 4.8) | Cùng ghi phòng ban và trạng thái làm việc | E60, E61, R63; `employees.e2e-spec.ts`, `prior-leavers.e2e-spec.ts` |
| Dấu Bộ phận Nhân sự | Cùng biểu mẫu Sửa; phòng ban Ngừng dùng vẫn đổi được dấu | H64; `department-hr-flag.e2e-spec.ts` |
| Danh mục Hệ thống tài khoản (FIN-02) | Dùng chung `useTreeFolds`; tham số mới có giá trị mặc định, hành vi không đổi | `use-tree-folds.test.ts`, test frontend của tài khoản |
| Xem trước `form-options` của phòng ban | Không sửa | `departments.e2e-spec.ts` |
| Câu báo nổi (toast) | Dùng dòng mô tả có sẵn, không sửa phần chung | R62 |

## Phòng ban, hồ sơ nhân viên vừa bị người khác xóa (MSG-CHUNG-10)

Theo mục 6 dòng 7 của `finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e0`. Dùng lại `StaleRecordService.describeRemoval` của FIN-02: đọc dòng nhật ký Xóa để biết ai xóa, vai trò, lúc nào. Hai mã lỗi mới `DEPARTMENT_REMOVED`, `EMPLOYEE_REMOVED` (409). Không migration, không route mới. Các đường đọc vẫn trả không tìm thấy như cũ, trừ `GET /departments/:id/form-options` (mở hộp Sửa) báo ai đã xóa cho người có quyền Sửa. Case R72, R73 của TC-07; R82, R83 của TC-09.

| Phần bị chạm | Vì sao | Case hoặc bộ đã chạy lại |
| --- | --- | --- |
| Sửa, Ngừng dùng, Dùng lại, Xóa phòng ban | Cùng chỗ đọc phòng ban trước khi ghi | `department*.e2e-spec.ts` |
| Mở hộp Sửa phòng ban | Đọc lựa chọn của phòng ban đã xóa; đọc lại khi hộp đang mở thì giữ biểu mẫu | R72, R73 |
| Sửa, nghỉ việc, làm việc lại, Xóa hồ sơ nhân viên | Cùng chỗ đọc hồ sơ trước khi ghi | `employees.e2e-spec.ts`, `resigned-access.e2e-spec.ts`, `resigned-approvals.e2e-spec.ts` |
| Bấm Xóa hồ sơ bị từ chối ngoài các lý do X1b đến X1e (mất mạng, hết quyền, bản ghi đã bị xóa) | Trước đây trang không báo gì; nay hiện câu báo trên trang | R82; `employee-pages.test.tsx` |

## Báo quản trị viên khi trưởng phòng chưa giữ vai trò Quản lý (TASK-1455)

Theo 4.7 3e và Bảng 3.3c. Tin ghi vào bảng thông báo chờ gửi trong cùng giao dịch lưu phòng ban, gửi bằng email như các dòng khác của Bảng 3.3c cho tới khi nối Lark (TASK-1149). Người nhận: mọi quản trị viên đang hoạt động của pháp nhân, kể cả khi chính người đó là trưởng phòng (Bảng 3.3c không nêu ngoại lệ). Không có ai thì không ghi tin và không nói đã báo. Câu trả lời của Lưu có thêm `isHeadWithoutRoleReported`; màn hình chỉ nói "Hệ thống đã báo" khi giá trị này đúng. Lưu ý trong hộp bỏ vế "Hãy báo quản trị viên nếu cần gán vai trò". Không migration. Case H74, E84.

| Phần bị chạm | Vì sao | Case hoặc bộ đã chạy lại |
| --- | --- | --- |
| Tin báo Tổng giám đốc về trưởng phòng | Ghi cùng lúc với tin mới | H22, H24 |
| Dấu Bộ phận Nhân sự | Cùng lần lưu | `department-hr-flag.e2e-spec.ts` |
| Mẫu tin FIN-01 | Thêm một mẫu | `notification-templates.spec.ts` |

## Không chọn mới người đã có ngày nghỉ việc (TASK-1468)

Theo QT-43.7 b (`finny-tai-lieu-ba/docs/r0-fin-01.md@d195d9e`). Hai điểm đặc tả không nói rõ, làm tạm trong lúc chờ BA (session điều phối đồng ý ngày 29/12/2026):

- Câu báo khi gửi thẳng, dùng cho cả ba ô: "Trưởng bộ phận QC đã có ngày nghỉ việc 20/01/2027 tại Mindra. Hãy chọn người khác".
- Chỉ xét hồ sơ ở đúng pháp nhân đang sửa, như gán vai trò (4.9 bước 3i) và người giữ quỹ. Biểu mẫu Thêm pháp nhân không lọc thêm, vì pháp nhân mới chưa có hồ sơ nào.

| Phần bị chạm | Vì sao | Case hoặc bộ đã chạy lại |
| --- | --- | --- |
| Ô Trưởng phòng ở Thêm, Sửa phòng ban | Danh sách chọn và chỗ kiểm lúc lưu | H120, E120, R120; `departments.e2e-spec.ts` |
| Ô Kế toán trưởng, Người đại diện theo pháp luật | Như trên | H121, E121, E122, R121; `companies.e2e-spec.ts` |
