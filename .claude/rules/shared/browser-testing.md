# Browser testing (playwright-cli) — bắt buộc

> Áp dụng mọi lúc cần mở/điều khiển trình duyệt: /spec explore app, /release browser mode, debug UI. Hook `.claude/hooks/playwright-guard.js` enforce các điểm dưới; skill `playwright-cli` có chi tiết lệnh.

- **Chỉ dùng wrapper `pw`**: `.claude/bin/pw <command>` (thay cho `playwright-cli`). Hook chặn `playwright-cli` gọi trực tiếp.
- **Chạy từ workspace root**: `pw` tự `cd` về root nên `chrome-profile/` và `.playwright-cli/` chỉ nằm ở workspace root, không bao giờ trong `src/` hay subfolder khác. Thấy các folder này ngoài root → xóa.
- **Session riêng theo workspace**: `pw` tự thêm `-s=<tên-folder-workspace>` (override bằng `PW_SESSION` hoặc `-s=`). Session playwright-cli là global trên máy — dùng chung `default` thì các workspace điều khiển tab của nhau.
- **Headed Chrome, không VS Code**: `pw open` luôn là `--browser=chrome --headed --profile=<root>/chrome-profile`. Không dùng `--extension`, không dùng browser tích hợp IDE/MCP browser để test app.
- **Giữ nguyên query params trên MỌI page**: nếu link user đưa có query params (token, tenant, …) thì app có thể phụ thuộc vào chúng. Navigation đầu tiên phải là **URL đầy đủ user cung cấp** (hoặc `pw set-url <url>`). Từ đó `pw goto <path>` tự append params đã nhớ (per origin, lưu ở `.playwright-cli/required-params.json`). Chưa có link đầy đủ → hỏi user, không tự bịa params.
- **Không điều hướng bằng JS** (`location.href=`, `history.pushState`) và không `reload` về URL không params. Sau mỗi bước, nếu output `Page URL:` thiếu params → hook cảnh báo → `pw goto` lại URL đầy đủ ngay.
- Artifacts (screenshot/pdf) lưu `.playwright-cli/` ở root, hoặc `docs/features/<group>/US-*/artifacts/` khi là evidence của TC.
- Khi test cho story: chụp ảnh cho mọi case PASS và FAIL, màn hình mới (mặc định, rỗng, lỗi), mỗi vai trò, mỗi kích thước cửa sổ đã kiểm. Chi tiết và cách đặt tên ở mục "Ảnh chụp làm bằng chứng" của skill 05-release.
