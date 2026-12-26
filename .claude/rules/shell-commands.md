# Lệnh shell đọc dữ liệu

> Auto mode chỉ tự duyệt được lệnh mà nó kiểm tra trước được. Lệnh có biến shell, `$(...)` hay vòng lặp thì bắt user duyệt tay.

- Lệnh chỉ đọc (git log, git diff, ls, grep, cat, sed -n...) viết ở dạng đơn giản: không biến shell (`$C`, `$B`), không `$(...)` hay backtick, không vòng `for` / `while`.
- Cần giá trị trung gian (mã commit, tên nhánh, đường dẫn) thì chạy một lệnh riêng để lấy, rồi dán giá trị thật vào lệnh sau.
- Đọc file, tìm theo tên hay theo nội dung thì ưu tiên công cụ Read, Grep, Glob thay cho lệnh shell.
- Cần làm nhiều việc giống nhau thì gọi nhiều lệnh đơn giản song song, không gộp vào một vòng lặp.
