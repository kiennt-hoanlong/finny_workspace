# Vận hành Finny

Tài liệu này ghi cách một bản mới lên máy chủ, chuyện gì xảy ra khi deploy hỏng, cách sao lưu và khôi phục database, và các kiểm tra CI chạy trước khi deploy. Quy ước viết code nằm ở [conventions.md](conventions.md).

Hiện chỉ có môi trường `dev` được deploy tự động. Bước deploy production trong `be-release.yml` còn là placeholder.

## 1. Một lần deploy gồm những bước nào

Push vào `develop` chạy `deploy-dev.yml`: CI của app có thay đổi, build image, rồi gọi `_deploy.yml`. Trên máy chủ, `_deploy.yml` làm lần lượt:

1. Ghi `.env` mới, giữ bản cũ thành `.env.prev`. Chép `tags.env` (tag image đang chạy) thành `tags.env.prev`.
2. Khởi động Postgres và Redis (stack `finny-infra-<env>`). Stack này tách khỏi app nên deploy app không khởi động lại database.
3. **Sao lưu database** bằng `infra/backup-postgres.sh <env> pre-deploy`. Sao lưu hỏng thì dừng ở đây, chưa có gì thay đổi.
4. Ghi tag mới vào `tags.env`, kéo image, `docker compose up -d`. Container backend chạy `prisma migrate deploy` rồi mới khởi động app.
5. Gọi các URL health trong tối đa 90 giây.

App "có thay đổi" là app có file khác với commit của lần chạy `deploy-dev.yml` thành công gần nhất, tức là bản đang chạy trên máy chủ. Vì vậy lần push sau một lần deploy hỏng sẽ build lại cả phần mà lần hỏng chưa đưa lên. App không có thay đổi thì giữ nguyên image đang chạy. Chạy tay workflow (`workflow_dispatch`) thì build và deploy lại cả hai app.

Thư mục deploy trên máy chủ là `~/<DEPLOY_PATH>`, mặc định `~/app`. Các lệnh bên dưới chạy trong thư mục đó.

## 2. Khi deploy hỏng

Nếu sau 90 giây health check vẫn chưa qua, workflow tự quay về bản trước rồi kết thúc với trạng thái lỗi. Dòng `::error::` cuối log cho biết kết quả:

| Thông báo | Nghĩa là | Việc cần làm |
| --- | --- | --- |
| `Deploy failed and was rolled back` | bản trước đang chạy lại | sửa lỗi rồi deploy lại |
| `the previous version is not healthy either` | bản trước cũng không lên được | vào máy chủ xem log, thường do migration (xem dưới) |
| `This was the first deploy` | chưa có bản nào để quay về | xem log của container |
| `The database backup failed, so nothing was deployed` | chưa có gì thay đổi | xem lỗi của `pg_dump` ngay phía trên |

Rollback trả lại **tag image** và **`.env`** của bản trước. Nó không trả lại:

- **Migration đã chạy.** Database giữ nguyên schema mới. Bản cũ chạy tiếp được hay không tuỳ migration đó có tương thích ngược không, xem [mục 5](#5-quy-tắc-cho-migration).
- **File compose và cấu hình nginx.** Hai thứ này đã được chép đè bằng bản mới.

Khi bản cũ không chạy được trên schema mới, có hai đường: sửa lỗi và deploy tiếp (nên chọn nếu sửa nhanh), hoặc khôi phục database từ bản `pre-deploy` theo [mục 4](#4-khôi-phục-database). Khôi phục làm mất mọi dữ liệu ghi sau thời điểm sao lưu.

## 3. Sao lưu database

```bash
cd ~/app
bash infra/backup-postgres.sh dev            # nhãn mặc định: manual
bash infra/backup-postgres.sh dev daily      # nhãn tự đặt
```

- File nằm ở `backups/<nhãn>-<giờ UTC>.dump`, định dạng custom của `pg_dump`, chỉ chủ thư mục đọc được.
- Script đọc thử file bằng `pg_restore --list` trước khi đặt tên chính thức. File không đọc được thì script báo lỗi và không để lại gì.
- Mỗi nhãn giữ 7 bản mới nhất (đổi bằng `BACKUP_KEEP`). Bản của nhãn khác không bị đụng tới, nên bản `daily` không đẩy bản `pre-deploy` ra.

**Sao lưu hằng ngày chưa được cài sẵn.** Deploy chỉ tạo bản `pre-deploy`. Để có bản hằng ngày, thêm một dòng vào crontab của tài khoản deploy trên máy chủ (`crontab -e`):

```
15 2 * * * cd ~/app && bash infra/backup-postgres.sh dev daily >> backups/backup.log 2>&1
```

**Chưa có bản sao ngoài máy chủ.** Mọi file sao lưu nằm cùng đĩa với database: hỏng đĩa hoặc mất máy là mất cả hai. Trước khi có dữ liệu thật, cần chép `backups/` sang nơi khác (ví dụ một bucket) và thử khôi phục từ đó.

## 4. Khôi phục database

Khôi phục thay toàn bộ database bằng nội dung của file sao lưu. Dữ liệu ghi sau thời điểm sao lưu sẽ mất.

```bash
cd ~/app
infra() { docker compose -p finny-infra-dev -f infra/docker-compose.yml --env-file .env "$@"; }
app()   { docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env "$@"; }

app stop be                                    # không ai ghi trong lúc khôi phục
bash infra/backup-postgres.sh dev pre-restore  # giữ lại trạng thái hiện tại, phòng khi chọn nhầm file

infra exec -T postgres dropdb -U finny --force finny
infra exec -T postgres createdb -U finny finny
infra exec -T postgres pg_restore -U finny -d finny --no-owner --exit-on-error < backups/<file>.dump

app up -d
```

Xoá rồi tạo lại database, không dùng `pg_restore --clean`: `--clean` chỉ xoá những bảng có trong file sao lưu, nên bảng do migration mới tạo ra sẽ còn lại và lần `migrate deploy` sau sẽ vấp vào nó.

File sao lưu chứa cả bảng `_prisma_migrations`, nên sau khi khôi phục database ở đúng trạng thái migration của thời điểm sao lưu. `tags.env` phải trỏ tới bản backend của thời điểm đó: backend mới hơn sẽ chạy lại các migration còn thiếu khi khởi động.

## 5. Quy tắc cho migration

Backend tự chạy migration khi khởi động, và rollback không hoàn tác migration. Vì vậy **một migration phải để bản backend ngay trước đó chạy tiếp được**. Thay đổi phá vỡ tương thích thì chia làm nhiều lần release:

| Muốn làm | Release 1 | Release 2 |
| --- | --- | --- |
| Xoá cột hoặc bảng | code thôi không đọc, không ghi cột đó | migration xoá cột |
| Đổi tên cột | thêm cột mới, code ghi cả hai và đọc cột mới | migration xoá cột cũ |
| Thêm cột bắt buộc | thêm cột cho phép null hoặc có default, code bắt đầu ghi | điền dữ liệu cũ, đặt `NOT NULL` |

Thêm bảng, thêm cột có default và thêm index thì làm trong một lần được.

Ngoại lệ đã có: migration `add_sessions` xoá cột `users.refreshTokenHash` trong cùng release với code thôi dùng nó. Khi bản này lên, mọi người dùng phải đăng nhập lại một lần, và bản backend trước đó không chạy được trên schema mới. Chấp nhận được vì hệ thống chưa có người dùng thật; từ nay làm theo bảng trên.

Không sửa file migration đã merge. Cần đổi thì viết migration mới.

## 6. Các kiểm tra CI liên quan

| Job | Ở đâu | Kiểm gì |
| --- | --- | --- |
| `integration` | `be-ci.yml` | áp toàn bộ migration lên một Postgres trống; so schema thu được với `schema.prisma` (lệch là đỏ: sửa schema mà quên tạo migration, hoặc sửa tay file migration); chạy test e2e trên Postgres và Redis thật |
| `audit` | `be-ci.yml`, `fe-ci.yml` | `pnpm audit --prod --audit-level high`: lỗ hổng mức high trở lên trong dependency của bản chạy thật |

Chạy các kiểm tra của job `integration` trên máy:

```bash
docker compose -f docker-compose.test.yml up -d --wait     # Postgres :55432, Redis :56379
pnpm --filter finny-be test:e2e                            # tự áp migration trước khi chạy
docker compose -f docker-compose.test.yml down
```

Khi job `audit` đỏ: nâng dependency lên bản đã vá. Nếu bản vá chưa có, hoặc lỗ hổng nằm trong một gói không chạy ở production, ghi mã GHSA vào `auditConfig.ignoreGhsas` trong `pnpm-workspace.yaml` kèm lý do và điều kiện gỡ ra.

## 7. Khóa mã hóa dữ liệu cá nhân

Backend mã hóa dữ liệu cá nhân (CCCD, mã số thuế, số sổ BHXH, số tài khoản nhận lương) trước khi lưu, bằng khóa trong biến `PII_ENCRYPTION_KEY`. Thiếu biến này hoặc sai định dạng thì backend không khởi động, và `_deploy.yml` dừng trước khi đụng tới máy chủ.

- **Tạo khóa:** `openssl rand -base64 32`, mỗi môi trường một khóa riêng. Lưu vào secret `PII_ENCRYPTION_KEY` của GitHub Environment.
- **Mất khóa là mất dữ liệu.** File sao lưu database chỉ chứa bản đã mã hóa. Giữ một bản của khóa ở nơi khác với `backups/` và khác với máy chủ.
- **Không đổi khóa khi đã có dữ liệu.** Giá trị đã lưu ghi kèm phiên bản khóa (`v1:`), nhưng backend hiện chỉ biết một khóa: đổi giá trị của secret làm mọi dữ liệu đã mã hóa không đọc được nữa. Đổi khóa cần một bản backend đọc được cả khóa cũ lẫn khóa mới và một lần mã hóa lại.
- **Khôi phục database** (mục 4) phải dùng đúng khóa của thời điểm sao lưu.
