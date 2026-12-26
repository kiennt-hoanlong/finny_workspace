# Bài học từ bug do sai sót khi code

File này là bộ nhớ chung của `/work`. Mỗi bài học là một lỗi đã từng lọt lên QC vì **code làm sai hoặc làm thiếu so với đặc tả đã có sẵn**, kèm cách tránh. `/work` đọc file này trước khi code; reviewer đối chiếu diff với từng bài học.

## Khi nào thêm bài học

Khi sửa một task `[Bug]`, xác định nguyên nhân trước khi sửa:

- **Tài liệu thay đổi:** bản đặc tả lúc code chưa có quy tắc đó, BA thêm hoặc đổi sau. Không thêm bài học; ghi nguyên nhân vào plan và báo cáo.
- **Sai sót khi code:** đặc tả lúc code đã có quy tắc đó nhưng code làm sai hoặc thiếu. Phải thêm bài học vào file này.

Không chắc thuộc loại nào: so bản đặc tả trong `docs/product/` ở commit đã code với bản BA mới nhất, rồi ghi rõ căn cứ. Vẫn không chắc thì hỏi session điều phối.

## Cách thêm

1. Viết bài học ở dạng **quy tắc chung**, áp dụng được cho task khác, không chỉ mô tả bug. Tối đa 4 dòng: lỗi, vì sao lọt, quy tắc phải làm, cách kiểm (test hoặc bước review).
2. Bài học trùng ý với bài đã có: bổ sung vào bài cũ (thêm mã task vào dòng Nguồn), không tạo bài mới.
3. Thêm vào cuối mục "Danh sách", mã tăng dần `L-<số ba chữ số>`.
4. File nằm ngay trong repo code, ở `.claude/skills/03-work/lessons.md`. Thêm bài học trên nhánh của task, commit riêng theo Conventional Commits (`docs(lessons): ...`) và đưa vào cùng PR của task. Không gắn thêm repo nào. Hai PR cùng thêm bài học mà bị conflict khi rebase thì giữ cả hai bài và đánh lại mã cho bài sau.
5. Báo về session điều phối mã bài học đã thêm.

## Danh sách

### L-001 · Câu báo không thay cho việc chặn, và phải xét lại ở mỗi yêu cầu
- Nguồn: TASK-1313, TASK-1317 (25/12/2026).
- Lỗi: đặc tả ghi "chỉ xem Hồ sơ của tôi và đăng xuất được"; code chỉ xét điều kiện một lần lúc đăng nhập để chọn trang mở đầu và câu báo, các API và màn hình khác không xét lại.
- Quy tắc: đặc tả nói "chỉ được", "không được", "chỉ xem" thì backend chặn ở mỗi yêu cầu, mặc định chặn và liệt kê phần được phép; frontend khóa ô, ẩn nút, chặn mọi đường dẫn khác, kể cả "/". Câu báo chỉ là phần thêm.
- Kiểm: test e2e gọi thẳng API bị cấm với phiên mới và phiên mở từ trước, nhận từ chối; test UI mở thẳng đường dẫn bị cấm.

### L-002 · Làm đủ mọi cột, bộ lọc, sắp xếp trong bảng đặc tả
- Nguồn: TASK-1318 (25/12/2026).
- Lỗi: đặc tả ghi tab Phiên đăng nhập "Cột, lọc, sắp xếp theo Bảng 3.8: người dùng, ...", API chỉ nhận lọc trạng thái, thiếu lọc người dùng.
- Quy tắc: khi đặc tả trỏ tới một bảng cột, lọc, sắp xếp, plan phải liệt kê từng cột, từng bộ lọc, từng cách sắp xếp thành dòng riêng, và mỗi bộ lọc có tham số trong DTO lẫn ô trên UI. So với các tab cùng màn để không làm lệch. Cột, bộ lọc hay cách sắp xếp nào chưa làm thì mở task hoặc hỏi ngay, không chỉ ghi trong plan.
- Kiểm: mỗi bộ lọc có ít nhất một test backend và một TC.

### L-003 · Danh sách gộp nhiều loại phải lấy đủ mọi loại
- Nguồn: TASK-1319 (25/12/2026).
- Lỗi: đặc tả ghi danh sách "Đề nghị chờ tôi duyệt" gồm loại Đổi tài khoản nhận lương và Đổi mã đối tác, code chỉ gọi API đề nghị lương nên danh sách luôn thiếu loại đối tác.
- Quy tắc: khi một danh sách có cột "Loại" hoặc đặc tả kể nhiều loại bản ghi, mỗi loại phải có nguồn dữ liệu trong code; loại nào thuộc phân hệ chưa làm thì ghi rõ trong plan và hỏi, không bỏ im lặng.
- Kiểm: có test với dữ liệu của từng loại, và test số đếm N gồm mọi loại.

### L-004 · Chuyển trang và bấm Back phải đọc lại trạng thái, không tin bộ nhớ đệm
- Nguồn: TASK-1339, TASK-1335, TASK-1338 (sai sót khi code), TASK-1341 (cùng dạng lỗi), 25/12/2026.
- Lỗi: frontend giữ phiên trong cache (`staleTime: Infinity`) và chỉ biết phiên đã hết khi một API trả 401. Trang không gọi API (trang chủ, trang 404) và nút Back của trình duyệt vẫn hiện màn cũ sau khi phiên hết hạn, bị kết thúc, đổi vai trò hoặc đã đăng xuất.
- Quy tắc: trạng thái do server quyết (phiên, quyền, vai trò, trạng thái bản ghi) không được chỉ dựa vào cache. Việc kiểm lại với server khi đổi route, kể cả Back, Forward và trang lấy lại từ bfcache (`pageshow` có `persisted`), phải nằm ở **một cơ chế dùng chung ở tầng router**, không viết riêng cho từng màn. Màn mới chỉ cần nằm dưới route có cơ chế đó, không tự gọi kiểm phiên. Sau thao tác đổi trạng thái (đăng xuất, kết thúc phiên, gán hay gỡ vai trò, duyệt, khóa) phải xóa hoặc làm mới query liên quan. Mục menu nào cũng phải có route thật.
- Cơ chế dùng chung: đang làm ở session gộp TASK-1335, TASK-1338, TASK-1339. Khi PR đó merge vào `develop`, session đó thay dòng này bằng tên file, hàm hoặc component cụ thể và cách dùng. Trước khi có cơ chế này, task nào đụng tới phiên hay quyền thì hỏi session điều phối, không tự viết cách kiểm riêng.
- Kiểm: mỗi màn có test: phiên bị kết thúc ở server thì lần điều hướng kế tiếp về màn đăng nhập kèm đúng câu báo. Có test: Back sau khi đăng xuất không hiện lại dữ liệu cũ. TC của `/release` có bước bấm Back sau mỗi thao tác đổi trạng thái.

### L-005 · Phần để lại cho story sau phải có story nhận
- Nguồn: TASK-1358 (25/12/2026).
- Lỗi: Bảng 3.8 và QT-34 e ghi lịch sử thay đổi có ở chi tiết người dùng, pháp nhân, vai trò; code chỉ làm cho pháp nhân, phòng ban, nhân viên. Trang người dùng ghi chú "belong to later stories" nhưng không story nào nhận, story gốc cũng không nhắc ở `in_scope` hay `out_of_scope`.
- Quy tắc: đặc tả kể một phần dùng cho nhiều đối tượng thì plan liệt kê từng đối tượng, mỗi đối tượng nằm ở `in_scope` hoặc ở `out_of_scope` kèm mã story hay mã task nhận việc. Không để lại việc chỉ bằng comment trong code. Dữ liệu mà màn hình sau cần đọc (như dòng nhật ký) phải ghi đủ ngay từ đầu.
- Kiểm: reviewer tìm "later stories", "story sau", "chưa làm" trong diff, mỗi chỗ phải có mã task; đối chiếu từng đối tượng đặc tả kể với `in_scope` và `out_of_scope`.

### L-006 · Câu trạng thái lấy nguyên văn và đủ biến thể từ đặc tả
- Nguồn: TASK-1353 (26/12/2026).
- Lỗi: đặc tả ghi câu chờ ở Hồ sơ của tôi phân biệt loại đề nghị (nhập, đổi, bỏ) kèm ngày gửi, và có câu riêng khi đề nghị gần nhất bị từ chối kèm lý do; code hiện một câu cố định cho mọi loại và không có câu từ chối. Đặc tả cũng ghi mục "Đề nghị chờ tôi duyệt" chỉ hiện với người duyệt được, code hiện cho mọi người và chỉ ghi việc hoãn ở `out_of_scope`, không có task nhận (xem thêm L-005).
- Quy tắc: câu hiện cho người dùng trong luồng chính và luồng ngoại lệ lấy nguyên văn từ đặc tả, đủ mọi biến thể đặc tả kể (loại, trạng thái, ngày, lý do). Khung Figma và đặc tả khác nhau thì theo đặc tả và hỏi, không lấy câu của Figma làm câu duy nhất. Điều kiện "chỉ hiện với", "chỉ hiện khi" của một mục menu hay một nút là quy tắc phải làm hoặc phải hỏi, không hoãn im lặng.
- Kiểm: plan liệt kê từng biến thể của mỗi câu thành dòng riêng; mỗi biến thể có một test frontend và một TC; mỗi điều kiện "chỉ hiện với" có test cho người thấy và người không thấy.

### L-007 · Route mới phải chạy qua máy chủ frontend và với mọi loại phiên
- Nguồn: TASK-1353 (26/12/2026), ba lỗi chỉ lộ ra khi chạy `/release` trên trình duyệt.
- Lỗi: test e2e backend gọi thẳng backend, test frontend dùng MSW, nên không test nào đi qua máy chủ frontend (`finny_fe/server`). Route tải tệp mới không có trong danh sách route nhận `multipart/form-data` của máy chủ này nên mọi lần tải bị từ chối 415. Người chưa có pháp nhân đang làm việc (chưa có vai trò, hoặc đã nghỉ việc ở mọi pháp nhân) không gửi được header pháp nhân mà lớp chặn CSRF đòi. Khi mở một route cho người đã nghỉ việc bằng `@AllowResigned()`, phần kiểm quyền trong service vẫn tin vai trò còn trên giấy nên người đó mở được giấy tờ không phải của mình.
- Quy tắc: thêm route ghi hoặc route nhận tệp thì thêm test ở `finny_fe/server/app.test.ts` cho đúng đường dẫn đó. Route không phụ thuộc pháp nhân đang làm việc (các route `/me`) phải có test với phiên không có pháp nhân đang làm việc. Mở một route cho nhóm người vốn bị chặn (`@AllowResigned()`, `@Public()`) thì đọc lại phần kiểm quyền của service sau route đó với giả định người gọi thuộc nhóm ấy, và thêm test gọi route với dữ liệu không phải của họ.
- Kiểm: `/release` chạy luồng có tải tệp trên trình duyệt thật ít nhất một lần cho mỗi loại phiên (có vai trò, chưa có vai trò, đã nghỉ việc); reviewer đối chiếu mỗi route mới với danh sách route của máy chủ frontend.
