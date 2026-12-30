# Vận hành Finny

Tài liệu này ghi cách một bản mới lên máy chủ, chuyện gì xảy ra khi deploy hỏng, cách sao lưu và khôi phục database, và các kiểm tra CI chạy trước khi deploy. Quy ước viết code nằm ở [conventions.md](conventions.md).

Hiện chỉ có môi trường `dev` được deploy tự động. Bước deploy production trong `be-release.yml` còn là placeholder.

## 1. Một lần deploy gồm những bước nào

Push vào `develop` chạy `deploy-dev.yml`: CI của app có thay đổi, build image, rồi gọi `_deploy.yml`. Trên máy chủ, `_deploy.yml` làm lần lượt:

1. Ghi `.env` mới, giữ bản cũ thành `.env.prev`. Sửa `tags.env` cho khớp với tag image mà container của từng app đang chạy (một lần deploy dừng giữa chừng có thể để lại tag của bản chưa từng chạy), rồi chép thành `tags.env.prev`.
2. **Xoá image cũ của app** và in dung lượng đĩa vào log, xem [mục 10](#10-image-cũ-và-dung-lượng-đĩa).
3. Khởi động Postgres và Redis (stack `finny-infra-<env>`). Stack này tách khỏi app nên deploy app không khởi động lại database.
4. **Sao lưu database** bằng `infra/backup-postgres.sh <env> pre-deploy`. Sao lưu hỏng thì dừng ở đây, chưa container nào bị thay.
5. Ghi tag mới vào `tags.env`, kéo image, `docker compose up -d`. Kéo image hỏng thì cũng dừng ở đây, chưa container nào bị thay. Container backend chạy `prisma migrate deploy` rồi mới khởi động app.
6. Gọi các URL health trong tối đa 90 giây.

App "có thay đổi" là app có file khác với commit của lần chạy `deploy-dev.yml` thành công gần nhất, tức là bản đang chạy trên máy chủ. Vì vậy lần push sau một lần deploy hỏng sẽ build lại cả phần mà lần hỏng chưa đưa lên. App không có thay đổi thì giữ nguyên image đang chạy. Chạy tay workflow (`workflow_dispatch`) thì build và deploy lại cả hai app.

Thư mục deploy trên máy chủ là `~/<DEPLOY_PATH>`, mặc định `~/app`. Các lệnh bên dưới chạy trong thư mục đó.

## 2. Khi deploy hỏng

Nếu sau 90 giây health check vẫn chưa qua, workflow tự quay về bản trước rồi kết thúc với trạng thái lỗi. Dòng `::error::` cuối log cho biết kết quả:

| Thông báo | Nghĩa là | Việc cần làm |
| --- | --- | --- |
| `Deploy failed and was rolled back` | bản trước đang chạy lại | sửa lỗi rồi deploy lại |
| `the previous version is not healthy either` | bản trước cũng không lên được | vào máy chủ xem log, thường do migration (xem dưới) |
| `This was the first deploy` | chưa có bản nào để quay về | xem log của container |
| `The database backup failed, so nothing was deployed` | chưa container nào bị thay | xem lỗi của `pg_dump` ngay phía trên |
| `The new images could not be pulled, so nothing was deployed` | chưa container nào bị thay; `.env` và `tags.env` đã về bản đang chạy | xem lỗi của `docker compose pull` ngay phía trên. `no space left on device` là đĩa đầy: xem [mục 10](#10-image-cũ-và-dung-lượng-đĩa) |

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

**Tệp tải lên không nằm trong bản sao lưu database.** Tệp tải lên (giấy tờ ngân hàng của FIN-01 QT-44.2, tệp của biểu mẫu FIN-02 và FIN-21) nằm trong bucket Cloud Storage ([mục 12](#12-lưu-tệp-tải-lên-trên-cloud-storage)). Script sao lưu chỉ chạy `pg_dump`. Bật soft delete hoặc object versioning trên bucket để lấy lại tệp bị xóa nhầm.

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

Trường mới trong response cũng theo tinh thần này: backend và frontend không lên cùng một lúc, nên schema của frontend đặt giá trị mặc định cho trường mà bản backend trước chưa trả. Ví dụ `isActiveDirector` của phiên (FIN-01 QT-10a f) thiếu thì coi là `false`: Tổng giám đốc chưa có lối vào danh sách Người dùng cho tới khi cả hai app đã lên, còn lại chạy như trước. Vì vậy không cần deploy theo thứ tự nào.

Ngoại lệ đã có: từ migration `20261230130000_fin13_payroll_by_employee`, web cần backend cùng bản. Hộp "Nhập bảng lương" gửi thêm tám ô tài khoản mà backend trước đó từ chối, nên mọi lần nhập đều lỗi. Biểu mẫu sửa nháp thì gửi thêm mã của nháp cho phép kiểm trực tiếp (`POST /journal-entries/validate`): backend trước đó trả 400 cho mọi nháp đang sửa, nên biểu mẫu mất cột tài khoản đối ứng và khung lưu chuyển tiền, còn lưu và ghi sổ vẫn chạy. Hai app lên trong một lần deploy thì không phải làm gì. Đưa từng app lên bằng tay thì backend trước, web sau. Thẻ trình duyệt mở từ trước lần deploy đó vẫn mở được lần nhập, nhưng ghi lý do bỏ qua theo hai lý do của bản cũ và báo đã ghi sổ đủ cả khi còn bút toán nháp: nhắc người dùng tải lại trang.

### Sau khi quay về bản backend trước `20261227090000_fin01_emergency_lock_flag` rồi lên lại

Cột `users.isEmergencyLocked` cho biết lần khóa hiện tại có phải khóa khẩn của Tổng giám đốc hay không; tài khoản bị khóa khẩn chỉ mở được bằng [lệnh quản trị theo văn bản](#14-lệnh-quản-trị-theo-văn-bản) (FIN-01 QT-10a e). Bản backend trước migration này không biết cột đó: trong lúc nó chạy, một lần khóa khẩn không được đánh dấu, và dấu cũ có thể còn trên tài khoản đã mở hoặc đã khóa lại bằng tay. Sau khi bản mới chạy lại, chạy câu lệnh dưới đây một lần. Nó tính lại dấu từ nhật ký, chỉ đổi dòng đang sai (kết quả `UPDATE 0` nghĩa là không có gì phải sửa), và chạy nhiều lần cũng không sao.

```sql
UPDATE "users" AS u
SET "isEmergencyLocked" = NOT u."isEmergencyLocked"
WHERE u."isEmergencyLocked" <> (
  u."status" = 'LOCKED'
  AND EXISTS (
    SELECT 1 FROM "audit_logs" AS a
    WHERE a."objectType" = 'USER'
      AND a."objectId" = u."id"
      AND a."action" = 'EMERGENCY_LOCK'
      AND a."after" ->> 'lockedAt' = to_char(u."lockedAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')
  )
);
```

Mở `psql` trên máy chủ bằng `docker compose -p finny-infra-<env> -f infra/docker-compose.yml --env-file .env exec postgres psql -U finny -d finny`, rồi dán câu lệnh.

### Sau khi quay về bản backend trước `20261229040000_fin13_line_employee_name_log` rồi lên lại

Cột `journal_entry_lines.employeeNameLogSeq` cho biết nhân viên trên dòng bút toán mang họ tên nào lúc ghi sổ (FIN-01 QT-21 l). Bản backend trước migration này không ghi cột đó: bút toán ghi sổ trong lúc nó chạy, của người đã từng đổi tên trước đó, sẽ hiện họ tên đầu tiên của người ấy; dòng bút toán được sửa sang nhân viên khác trong lúc đó cũng hiện sai họ tên. Sau khi bản mới chạy lại, chạy câu lệnh dưới đây một lần trong `psql` (cách mở ở mục trên). Đây là câu của chính migration `20261229040100_fin13_line_employee_name_backfill`: chỉ sửa dòng còn trống hoặc còn giữ giá trị của nhân viên cũ, chạy nhiều lần cũng không sao. Đo trên 540.000 dòng, 5.000 nhân viên, 18.000 lần sửa bút toán: khoảng 6 giây. Một trường hợp câu lệnh không sửa được: trong lúc bản cũ chạy, bút toán được sửa sang người khác rồi sửa về đúng người ban đầu; dòng đó giữ họ tên lúc ghi lần đầu.

```sql
WITH "found" AS (
  -- Who was on each line when an amendment found it.
  SELECT r."id" AS "revisionId", b ->> 'id' AS "lineId", b -> 'employee' ->> 'id' AS "employeeId"
  FROM "journal_entry_revisions" AS r
  CROSS JOIN LATERAL jsonb_array_elements(r."before" -> 'lines') AS b
  WHERE r."kind" = 'AMEND'
), "put_on" AS (
  -- The last amendment that found the line without the employee it has now: it put them there.
  SELECT line."id" AS "lineId", max(r."editedAt") AS "at"
  FROM "journal_entry_revisions" AS r
  JOIN "journal_entry_lines" AS line
    ON line."journalEntryId" = r."journalEntryId" AND line."employeeId" IS NOT NULL
  LEFT JOIN "found"
    ON "found"."revisionId" = r."id"
   AND "found"."lineId" = line."id"
   AND "found"."employeeId" = line."employeeId"
  WHERE r."kind" = 'AMEND' AND "found"."revisionId" IS NULL
  GROUP BY line."id"
), "first_posted" AS (
  -- An amendment moves `postedAt`: the first posting is on the first revision.
  SELECT "journalEntryId", min("previousPostedAt") AS "at"
  FROM "journal_entry_revisions"
  GROUP BY "journalEntryId"
), "renamed" AS (
  SELECT posted."id", max(a."seq") AS "seq"
  FROM "journal_entry_lines" AS posted
  JOIN "journal_entries" AS e ON e."id" = posted."journalEntryId" AND e."postedAt" IS NOT NULL
  LEFT JOIN "put_on" ON "put_on"."lineId" = posted."id"
  LEFT JOIN "first_posted" ON "first_posted"."journalEntryId" = e."id"
  JOIN "audit_logs" AS a
    ON a."objectType" = 'EMPLOYEE'
   AND a."objectId" = posted."employeeId"
   AND a."action" = 'UPDATE'
   AND a."before" ? 'fullName'
   AND a."occurredAt" <= COALESCE("put_on"."at", "first_posted"."at", e."postedAt")
  GROUP BY posted."id"
)
UPDATE "journal_entry_lines" AS l
SET "employeeNameLogSeq" = "renamed"."seq"
FROM "renamed"
WHERE l."id" = "renamed"."id"
  -- Empty, or left from the employee the line had before.
  AND NOT EXISTS (
    SELECT 1 FROM "audit_logs" AS own
    WHERE own."seq" = l."employeeNameLogSeq" AND own."objectId" = l."employeeId"
  );
```

### Sau khi quay về bản backend trước `20261230090000_fin03_partner_imported_codes` rồi lên lại

Bảng `partner_imported_codes` giữ mã của dòng nhập Excel đã chọn "Dùng đối tác này", làm mã cũ của đối tác được chọn (FIN-03 QT-22 b). Bản backend trước migration này không đọc bảng đó: trong lúc nó chạy, mã ấy có thể được đặt cho một đối tác khác, và về sau gõ mã đó vào ô tìm sẽ ra hai đối tác. Sau khi bản mới chạy lại, chạy câu lệnh dưới đây một lần trong `psql` (cách mở ở mục trên). Câu lệnh chỉ đọc. Nó tìm cả đối tác đã nhận mã đó rồi đổi sang mã khác, vì mã đó khi ấy là mã cũ của cả hai. Nó bỏ qua đối tác đã xoá, mã cũ của đối tác đã gộp và cặp đã gộp vào nhau. Đối tác nhận mã đó rồi gộp vào một đối tác thứ ba thì vẫn có trong kết quả, vì gõ mã vẫn ra hai đối tác.

```sql
SELECT kept."code", holder."code" AS "partnerWithTheOldCode",
       taker."code" AS "otherPartner", taker."name" AS "otherPartnerName"
FROM "partner_imported_codes" AS kept
JOIN "partners" AS holder
  ON holder."id" = kept."partnerId"
 AND holder."deletedAt" IS NULL AND holder."status" <> 'MERGED'
JOIN "partners" AS taker
  ON taker."id" <> holder."id"
 AND taker."deletedAt" IS NULL AND taker."mergedIntoId" IS DISTINCT FROM holder."id"
 AND (
   taker."code" = kept."code"
   OR EXISTS (
     SELECT 1 FROM "partner_code_changes" AS change
     WHERE change."partnerId" = taker."id"
       AND change."status" = 'APPROVED' AND change."oldCode" = kept."code"
   )
 )
WHERE kept."removedAt" IS NULL;
```

Không ra dòng nào thì không phải làm gì. Có dòng thì mở trang chi tiết của đối tác ở cột `partnerWithTheOldCode`, bấm **Xóa** bên cạnh mã đó ở mục Mã cũ. Từ đó mã chỉ còn của đối tác ở cột `otherPartner`, và lần xoá có trong nhật ký.

Dòng nhập được chọn "Dùng đối tác này" trong lúc bản cũ chạy không để lại mã cũ, như các dòng đã chọn trước bản này.

### Quay về bản backend trước `20261230120200_fin03_walk_in_partner` khi đã có Khách lẻ

Khách lẻ do lệnh ở [mục 13](#13-cập-nhật-dữ-liệu-nạp-sẵn) thêm vào, mang nguồn tạo `SEEDED` và không có người tạo (FIN-03 QT-37). Bản backend trước migration này không biết cả hai điều đó, nên trả lỗi mỗi khi phần đang đọc có Khách lẻ: danh bạ, trang chi tiết, ô chọn đối tác. Dữ liệu không hỏng. Trước khi quay về, tạm ẩn Khách lẻ trong `psql` (cách mở ở mục trên):

```sql
UPDATE "partners" SET "deletedAt" = now() WHERE "source" = 'SEEDED' AND "deletedAt" IS NULL;
```

Chứng từ đã chọn Khách lẻ giữ nguyên; trong lúc ẩn thì không chọn được Khách lẻ trên chứng từ mới. Sau khi bản mới chạy lại, cho hiện trở lại:

```sql
UPDATE "partners" SET "deletedAt" = NULL WHERE "source" = 'SEEDED';
```

Chưa chạy lệnh ở mục 13 thì chưa có dòng này, cả hai câu đều trả `UPDATE 0`. Lúc lệnh thêm Khách lẻ, tab trình duyệt mở từ trước còn chạy code cũ của trang web và cũng không đọc được dòng này: nhắc người dùng tải lại trang.

### Sau khi quay về bản backend trước `20261230120400_fin03_merge_moved_entries` rồi lên lại

Cột `partner_merge_suggestions.movedEntryIds` ghi những bút toán nháp mà mỗi lần gộp đối tác đã chuyển sang đối tác giữ lại; "Xem bản chụp" ở thẻ Lịch sử gộp đọc cột này (FIN-03 4.3 bước 6). Bản backend trước migration này không ghi cột đó: lần gộp được xác nhận trong lúc nó chạy chỉ có số chứng từ đã chuyển, và bản chụp báo các chứng từ ấy "không hiện ở đây vì đã xóa hoặc thuộc pháp nhân bạn không có quyền Xem", dù chúng vẫn còn. Sau khi bản mới chạy lại, chạy câu lệnh dưới đây một lần trong `psql` (cách mở ở mục trên). Đây là câu của chính migration, chỉ thêm điều kiện cuối: nó tìm lại các bút toán từ nhật ký cho những lần gộp còn trống cột này. Lần gộp không chuyển bút toán nào thì không bị đụng tới, `UPDATE 0` nghĩa là không có gì phải sửa, và chạy nhiều lần cũng không sao.

```sql
UPDATE "partner_merge_suggestions" AS s
SET "movedEntryIds" = moved."entryIds"
FROM (
  SELECT m."objectId" AS "suggestionId", array_agg(e."objectId" ORDER BY e."seq") AS "entryIds"
  FROM "audit_logs" AS m
  JOIN "audit_logs" AS e ON e."traceId" = m."traceId"
  WHERE m."objectType" = 'PARTNER_MERGE_SUGGESTION'
    AND m."action" = 'APPROVE'
    AND e."objectType" = 'JOURNAL_ENTRY'
    AND e."action" = 'UPDATE'
    AND e."before" ->> 'partnerId' = m."after" ->> 'mergedPartnerId'
    AND e."after" ->> 'partnerId' = m."after" ->> 'keptPartnerId'
  GROUP BY m."objectId"
) AS moved
WHERE s."id" = moved."suggestionId"
  AND cardinality(s."movedEntryIds") = 0;
```

### Sau khi quay về bản backend trước `20261230100000_fin13_typed_document_numbers` rồi lên lại

Từ migration này, bút toán của hai đối tác khác nhau được mang cùng một số chứng từ gõ tay (FIN-13 QT-09 c), nên ràng buộc cũ của database trên số chứng từ không còn. Bản backend trước đó vẫn tự chặn số gõ tay bị trùng, nhưng lúc hệ thống cấp số thì bản đó dựa vào ràng buộc cũ: trong lúc nó chạy, hệ thống có thể cấp lại một số đã có người gõ tay. Sau khi bản mới chạy lại, chạy câu lệnh dưới đây trong `psql` (cách mở ở mục trên) để tìm các cặp trùng đó. Câu lệnh chỉ đọc; không ra dòng nào nghĩa là không có gì phải sửa.

```sql
SELECT s."companyId", s."documentNumber", s."entryNumber" AS "systemEntry", t."entryNumber" AS "typedEntry"
FROM "journal_entries" AS s
JOIN "journal_entries" AS t
  ON t."companyId" = s."companyId"
 AND t."documentTypeId" = s."documentTypeId"
 AND t."documentCycleKey" = s."documentCycleKey"
 AND t."documentNumber" = s."documentNumber"
WHERE s."origin" = 'MANUAL' AND s."documentNumberSource" = 'SYSTEM' AND s."status" = 'POSTED'
  AND t."origin" = 'MANUAL' AND t."documentNumberSource" = 'MANUAL' AND t."status" = 'POSTED'
ORDER BY s."companyId", s."documentNumber";
```

Có dòng nào thì báo kế toán hủy bút toán ở cột `systemEntry` rồi lập lại: bản mới cấp số kế tiếp chưa ai dùng. Bút toán đó thuộc kỳ đã khóa thì mở lại kỳ đó rồi mới hủy được; các kỳ khóa sau nó phải mở trước, từ kỳ sau cùng lùi về. Năm của bút toán đã phát hành báo cáo tài chính thì không hủy được, kể cả khi đã mở lại kỳ: để nguyên, sổ vẫn đúng, chỉ có hai bút toán mang cùng số chứng từ.

### Không quay về bản backend trước `20261230110000_fin13_entry_import_enums` khi đã có lần nhập bút toán nhập bù

Từ migration này, bút toán lập từ tệp nhập bù mang nguồn gốc `ENTRY_IMPORT` (FIN-13 UC 4.17). Bản backend trước đó không biết giá trị này và trả lỗi 500 mỗi khi phần đang đọc có một bút toán như vậy, dù còn Nháp: danh sách bút toán, trang chi tiết, sửa và ghi sổ, sổ chi tiết tài khoản, lưu chuyển tiền, khóa kỳ, version MISA, lượt kiểm sổ ban đêm. Dữ liệu không hỏng: bản mới chạy lại là đọc được như cũ, không phải chạy câu lệnh nào.

Lượt kiểm sổ ban đêm còn một chỗ nữa. Dòng lấy từ tệp có thể nằm trong bút toán lập tay (chứng từ của tệp được gộp vào nháp có sẵn), và vẫn ở đó sau khi lần nhập bị xóa. Số dòng của tệp nằm trong mã kiểm tra của bút toán, nên bản cũ tính ra mã khác và báo bút toán đó bị sửa ngoài app.

Vì vậy trước khi quay về, đếm số lần nhập và số dòng lấy từ tệp trong `psql` (cách mở ở mục trên):

```sql
SELECT count(*) FROM "entry_imports";
SELECT count(*) FROM "journal_entry_lines" WHERE "entryImportRow" IS NOT NULL;
```

Cả hai ra 0 thì quay về được. Có số khác 0 thì không quay về, mà sửa lỗi bằng một bản mới hơn.

Lúc đưa bản có migration này lên, tab trình duyệt mở từ trước còn chạy code cũ của trang web và cũng không đọc được các bút toán đó: nhắc người dùng tải lại trang.

### Sau khi quay về bản backend trước `20261230130000_fin13_payroll_by_employee` rồi lên lại

Từ migration này, bảng lương nhập bù được nhận theo từng nhân viên (FIN-13 4.16): dòng sai trong tệp bị bỏ qua, các dòng còn lại vẫn thành bút toán nháp, và nháp nào đủ điều kiện thì ghi sổ trước. Bảng `payroll_import_rows` giữ từng dòng của tệp, bảng `payroll_import_marks` giữ các chỗ phòng ban còn thiếu hoặc không dùng được. Bản backend trước đó không đọc hai bảng này, và coi lần nhập đã ghi sổ là lần không còn nháp nào. Trong lúc nó chạy, hai việc có thể xảy ra mà không ai được báo:

- Hủy một lần nhập mới ghi sổ được một phần, hoặc hủy riêng bút toán đã ghi sổ cuối cùng của lần đó, thì các nháp chưa ghi sổ vẫn còn trong lần nhập đã hủy.
- Nháp có mã phòng ban không dùng được vẫn ghi sổ được với phòng ban để trống, nếu tài khoản của dòng không bắt buộc phòng ban.

Sau khi bản mới chạy lại, chạy hai câu lệnh dưới đây trong `psql` (cách mở ở mục trên). Cả hai chỉ đọc; không ra dòng nào nghĩa là không có gì phải sửa.

```sql
-- Drafts left in a cancelled import.
SELECT p."companyId", to_char(p."salaryMonth", 'MM/YYYY') AS "salaryMonth", e."id" AS "draftId"
FROM "payroll_imports" AS p
JOIN "journal_entries" AS e ON e."payrollImportId" = p."id" AND e."status" = 'DRAFT'
WHERE p."status" = 'CANCELLED'
ORDER BY p."companyId", p."salaryMonth", e."id";

-- Entries posted without the department their row of the file named.
SELECT e."companyId", e."entryNumber", l."lineNo", m."params" ->> 'departmentCode' AS "departmentInFile"
FROM "payroll_import_marks" AS m
JOIN "journal_entries" AS e ON e."id" = m."journalEntryId" AND e."status" = 'POSTED'
JOIN "journal_entry_lines" AS l ON l."id" = m."lineId" AND l."departmentId" IS NULL
WHERE m."code" = 'DEPARTMENT_INVALID' AND m."dismissedAt" IS NULL
ORDER BY e."companyId", e."entryNumber", l."lineNo";
```

Câu thứ nhất có dòng thì báo kế toán mở từng nháp đó ở thẻ **Bút toán nháp và đã hủy** của Sổ Nhật ký chung rồi xóa; bản mới không cho ghi sổ nháp của lần nhập đã hủy. Câu thứ hai có dòng thì báo kế toán mở bút toán đó: cần phòng ban thì sửa bút toán để điền, không cần thì để nguyên.

Lần nhập do bản mới lập mà bản cũ mở ra thì chỉ có số nhân viên bị bỏ qua, không có danh sách, và phần nháp còn lại không ghi sổ tiếp được; bản mới chạy lại thì đủ. Riêng lần nhập không nhận được nhân viên nào thì bản cũ báo lỗi hệ thống (500) khi bấm ghi sổ, và coi tháng lương đó đã có lần nhập nên từ chối tệp mới: xóa lần nhập đó rồi nhập lại. Lần nhập lập trong lúc bản cũ chạy thì bản mới đọc như các lần nhập trước đó: cột Lương và Phụ cấp hiện dấu gạch ngang, không phải sửa gì.

Khi chỉ quay một app về bản cũ bằng tay thì quay cả hai: hộp nhập bảng lương của bản mới gửi thêm tám ô tài khoản, bản backend cũ không biết các ô đó nên từ chối cả yêu cầu.

### Sau khi quay về bản backend trước `20261230130100_fin13_payroll_month_by_employee` rồi lên lại

Từ migration này, một tháng được nhập nhiều tệp lương, mỗi nhân viên có một bút toán lương còn hiệu lực trong tháng (FIN-13 4.16, ngoại lệ 2i). Cột `journal_entries.payrollMonth` giữ tháng lương của từng bút toán, để trống khi lần nhập đã hủy; ràng buộc của database trên cột này chặn hai người cùng nhập một nhân viên một lúc. Bản backend trước đó không ghi cột này. Sau khi bản mới chạy lại, chạy lần lượt ba câu lệnh dưới đây trong `psql` (cách mở ở mục trên). Hai câu `UPDATE` chỉ đổi dòng đang sai (kết quả `UPDATE 0` nghĩa là không có gì phải sửa), và chạy nhiều lần cũng không sao.

Câu thứ nhất bỏ tháng ở các lần nhập mà bản cũ đã hủy. Câu này phải chạy trước câu thứ ba, vì lần nhập thay cho nó có thể có cùng nhân viên:

```sql
UPDATE "journal_entries" AS e
SET "payrollMonth" = NULL
FROM "payroll_imports" AS p
WHERE p."id" = e."payrollImportId" AND p."status" = 'CANCELLED' AND e."payrollMonth" IS NOT NULL;
```

Câu thứ hai chỉ đọc: tìm nhân viên có hai bút toán lương còn hiệu lực trong một tháng, do hai người nhập cùng lúc trong khi bản cũ chạy:

```sql
SELECT e."companyId", to_char(p."salaryMonth", 'MM/YYYY') AS "salaryMonth", n."code" AS "employeeCode",
  array_agg(COALESCE(e."entryNumber", 'nháp ' || e."id") ORDER BY e."createdAt") AS "entries"
FROM "journal_entries" AS e
JOIN "payroll_imports" AS p ON p."id" = e."payrollImportId" AND p."status" <> 'CANCELLED'
JOIN "employees" AS n ON n."id" = e."payrollEmployeeId"
WHERE e."status" <> 'CANCELLED'
GROUP BY e."companyId", p."salaryMonth", n."code"
HAVING count(*) > 1
ORDER BY e."companyId", p."salaryMonth", n."code";
```

Có dòng nào thì báo kế toán giữ một bút toán của nhân viên đó, xóa hoặc hủy các bút toán còn lại, rồi mới chạy câu thứ ba. Còn dòng nào mà vẫn chạy thì câu thứ ba báo lỗi `duplicate key` và không sửa gì.

```sql
UPDATE "journal_entries" AS e
SET "payrollMonth" = p."salaryMonth"
FROM "payroll_imports" AS p
WHERE p."id" = e."payrollImportId" AND p."status" <> 'CANCELLED'
  AND e."payrollMonth" IS DISTINCT FROM p."salaryMonth";
```

Chưa chạy các câu lệnh này thì bản mới vẫn bỏ qua đúng nhân viên đã có lương, vì phép kiểm đọc tháng của lần nhập. Chỉ có một việc bị kẹt cho tới khi chạy xong: nhân viên còn nháp hoặc bút toán đã bị đảo trong một lần nhập mà bản cũ đã hủy thì nhập lại sẽ báo lỗi.

### Sau lần đầu lên bản có `20261230130100_fin13_payroll_month_by_employee`

Từ bản này, app không để một nhân viên có hai bút toán lương còn hiệu lực (Nháp hoặc Đã ghi sổ) trong một tháng, tính cả bản "Lập lại bút toán đúng". Cặp bút toán do bản cũ để lại thì app không tự tìm. Chạy câu dưới đây **một lần** ngay sau khi lên bản này, trong `psql` (cách mở ở mục trên); đã quay về bản cũ rồi lên lại thì chạy thêm một lần. Câu này chỉ đọc, và bắt cả hai chiều: bút toán được lập lại rồi tệp của tháng mới được nhập lại, hoặc tệp được nhập lại trước rồi bút toán cũ mới được lập lại.

```sql
WITH RECURSIVE "pay" AS (
  SELECT e."id", e."companyId", e."entryNumber", e."status", e."createdAt",
    e."payrollEmployeeId" AS "employeeId", p."salaryMonth"
  FROM "journal_entries" AS e
  JOIN "payroll_imports" AS p ON p."id" = e."payrollImportId"
  UNION ALL
  SELECT r."id", r."companyId", r."entryNumber", r."status", r."createdAt",
    "pay"."employeeId", "pay"."salaryMonth"
  FROM "pay"
  JOIN "journal_entries" AS r ON r."copiedFromEntryId" = "pay"."id" AND r."copyKind" = 'REDO'
)
SELECT "pay"."companyId", to_char("pay"."salaryMonth", 'MM/YYYY') AS "salaryMonth",
  n."code" AS "employeeCode",
  array_agg(COALESCE("pay"."entryNumber", 'nháp ' || "pay"."id") ORDER BY "pay"."createdAt") AS "entries"
FROM "pay"
JOIN "employees" AS n ON n."id" = "pay"."employeeId"
WHERE "pay"."status" IN ('DRAFT', 'POSTED')
GROUP BY "pay"."companyId", "pay"."salaryMonth", n."code"
HAVING count(*) > 1
ORDER BY "pay"."companyId", "pay"."salaryMonth", n."code";
```

Có dòng nào thì báo kế toán giữ một bút toán của nhân viên đó, xóa bản Nháp hoặc hủy bút toán Đã ghi sổ còn lại. Phải làm xong trước khi bấm **Ghi sổ lần nhập** của tháng đó: nút này không hỏi lại, nên nhân viên sẽ có hai bút toán lương Đã ghi sổ mà không có câu báo nào.

### Sau khi quay về bản backend trước `20261230140000_fin13_payroll_source_month` rồi lên lại

Không phải chạy gì. Từ migration này, bút toán sinh ra từ một bút toán lương nhập bù (bút toán đảo, bản "Lập lại bút toán đúng", bản "Nhân bản", kể cả bản chép của bản chép) được che với người không được xem lương từng người, như chính bút toán lương đó (FIN-13, mục "Ai thấy số liệu và dòng lương"). Cột `journal_entries.payrollSourceMonth` giữ tháng lương của bút toán lương đầu tiên. Bản backend trước đó không ghi cột này, nhưng database tự điền lúc thêm bút toán (trigger `journal_entries_pay_source`), nên bút toán lập trong lúc bản cũ chạy cũng được che khi bản mới lên lại. Riêng trong lúc bản cũ còn chạy thì nó chưa biết che: người có quyền Xem vẫn thấy mã nhân viên và số tiền ở các bút toán đó.

Muốn kiểm thì chạy câu dưới đây trong `psql` (cách mở ở mục trên). Nó đếm bút toán sinh ra từ bút toán lương mà thiếu tháng lương, kết quả phải là 0:

```sql
SELECT count(*)
FROM "journal_entries" AS e
JOIN "journal_entries" AS s ON s."id" IN (e."reversesEntryId", e."copiedFromEntryId")
WHERE e."payrollSourceMonth" IS NULL
  AND (s."payrollImportId" IS NOT NULL OR s."payrollSourceMonth" IS NOT NULL);
```

Câu trên không thấy bản chép mà bút toán nguồn, một bản nháp, đã bị xóa. Bản chép lập từ migration này trở đi không cần nguồn nữa: tháng lương nằm trên chính nó. Bản chép lập trước đó thì tìm bằng câu dưới đây. Bản chép của bút toán thường cũng hiện ra, nên có dòng chưa phải là lỗi: cột `sourceOfSource` là bút toán mà bản nháp đã xóa được chép từ đó, đọc ở dòng tạo của nó trong nhật ký. Cột này dẫn tới một bút toán lương thì báo đội phát triển điền tháng lương cho bản chép.

```sql
SELECT e."id", e."entryNumber", e."copiedFromEntryId" AS "deletedSource",
  l."after" ->> 'copiedFromEntryId' AS "sourceOfSource"
FROM "journal_entries" AS e
LEFT JOIN "audit_logs" AS l
  ON l."objectType" = 'JOURNAL_ENTRY' AND l."objectId" = e."copiedFromEntryId" AND l."action" = 'CREATE'
WHERE e."copiedFromEntryId" IS NOT NULL
  AND e."payrollSourceMonth" IS NULL
  AND NOT EXISTS (SELECT 1 FROM "journal_entries" AS s WHERE s."id" = e."copiedFromEntryId")
ORDER BY e."createdAt", e."id";
```

### Migration nạp sẵn của FIN-02

Migration nạp sẵn của FIN-02 (chỉ tiêu báo cáo, dòng gắn, dòng nối: `20261223090100`, `20261223090200`) nối dữ liệu với tài khoản dùng chung theo số hiệu. Database không còn tài khoản đó thì dòng bị bỏ qua, migration vẫn chạy xong. `prisma migrate deploy` không in dòng nào bị bỏ qua; Postgres ghi mức `WARNING` vào log máy chủ. Sau lần deploy có hai migration này, xem log rồi thêm tay các dòng thiếu ở màn Chỉ tiêu báo cáo và Nối lưu chuyển tiền:

```bash
docker compose logs postgres 2>&1 | grep 'nap-san-'
```

## 6. Các kiểm tra CI liên quan

| Job | Ở đâu | Kiểm gì |
| --- | --- | --- |
| `integration` | `be-ci.yml` | áp toàn bộ migration lên một Postgres trống; so schema thu được với `schema.prisma` (lệch là đỏ: sửa schema mà quên tạo migration, hoặc sửa tay file migration); chạy test e2e trên Postgres và Redis thật |
| `audit` | `be-ci.yml`, `fe-ci.yml` | `pnpm audit --prod --audit-level high`: lỗ hổng mức high trở lên trong dependency của bản chạy thật |
| `build` | `be-ci.yml` | build backend, chạy thử bản build bằng `pnpm check-build` ([mục 15](#15-tiến-trình-đọc-tệp-excel)), rồi build image |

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
- **Khóa băm `PII_HASH_KEY`:** cạnh mỗi số đã mã hóa, backend lưu một mã băm có khóa để tìm hai hồ sơ trùng số (CCCD, mã số thuế, BHXH, số tài khoản nhận lương). Tạo bằng `openssl rand -base64 32`, khác `PII_ENCRYPTION_KEY`, lưu vào secret `PII_HASH_KEY`. Đổi khóa này làm mọi kiểm tra trùng sai cho tới khi tính lại toàn bộ mã băm, nên cũng không đổi khi đã có dữ liệu.

## 8. Cài đặt ban đầu

Chạy một lần khi đưa Finny vào dùng, sau lần deploy đầu tiên (FIN-01 QT-47). Script tạo hai công ty, tám phòng ban, tám tài khoản kèm hồ sơ nhân viên, vai trò và ma trận quyền nạp sẵn, rồi gửi mật khẩu tạm tới email của tám người.

Script không chạy khi deploy và không phải migration: người vận hành chạy tay trong container backend.

```bash
# Tệp dữ liệu thật do công ty cung cấp; không đưa vào repo. Mẫu: finny_be/prisma/setup-data.example.json
docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env exec be node dist/setup.js --data /run/setup-data.json
```

- **Tệp dữ liệu** có họ tên, email, mã nhân viên, ngày vào làm của tám người và mã của tám phòng ban. Script kiểm tệp trước; sai chỗ nào thì dừng và nêu chỗ đó, không lưu gì.
- **Chạy lại** trên database đã cài đặt thì script báo "already set up" và không đổi gì.
- **Email mật khẩu tạm** cần một dịch vụ gửi thư thật (mục 9). Mật khẩu tạm chỉ có trong email, hạn 24 giờ, không lưu ở đâu khác và không tự gửi lại. Sau khi chạy, xem bảng `notification_outbox`: dòng `TEMP_PASSWORD` có `status = FAILED` là email chưa tới.
- **Gửi lại cho quản trị viên chưa từng đăng nhập** (mật khẩu tạm hết hạn, hoặc email lúc cài đặt bị lỗi):

  ```bash
  docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env exec be node dist/setup.js --resend quantri@mindra.vn --run-by "Họ tên người chạy"
  ```

  Lần chạy này được ghi nhật ký kèm họ tên người chạy và báo cho các Tổng giám đốc.

  Script thoát với mã 2 trong hai trường hợp, và in rõ trường hợp nào:
  - Email mật khẩu tạm không gửi được: mật khẩu cũ đã hết dùng. Sửa cấu hình thư rồi chạy lại lệnh.
  - Thông báo kiểm soát cho Tổng giám đốc không gửi được: mật khẩu tạm đã tới nơi, đừng chạy lại lệnh (chạy lại sẽ thay mật khẩu vừa gửi). Tự báo cho các Tổng giám đốc; dòng tin lỗi nằm trong `notification_outbox`.

  Với người đã từng đăng nhập, script dừng: trường hợp đó đi theo lệnh quản trị theo văn bản (QT-48, [mục 14](#14-lệnh-quản-trị-theo-văn-bản)), nhưng việc cấp lại mật khẩu tạm của lệnh đó chưa làm. Bảy tài khoản còn lại thì quản trị viên cấp lại mật khẩu tạm trên màn hình.

**Làm tiếp ngay sau đó:** chạy lệnh cập nhật dữ liệu nạp sẵn ở [mục 13](#13-cập-nhật-dữ-liệu-nạp-sẵn). Database dựng từ migration còn mang một số giá trị nạp sẵn cũ cho tới khi lệnh này chạy với `--apply`.

## 9. Gửi email thông báo

Finny gửi email bảo mật và thông báo kiểm soát ngay sau khi thay đổi đã lưu, không qua tiến trình nền. Bảng `notification_outbox` là sổ theo dõi từng tin: `PENDING` (chờ gửi), `SENT`, `FAILED`, kèm số lần thử và lỗi cuối.

- Tin lỗi được tự gửi lại 3 lần, cách nhau `NOTIFICATION_RETRY_SECONDS` (mặc định 5 phút), rồi giữ `FAILED`. Lỗi mà dịch vụ gửi thư báo là lâu dài (Resend trả 4xx khác 429, ví dụ domain chưa xác minh) thì không gửi lại: sửa cấu hình trước.
- Mọi lần gửi của một tin mang cùng khóa chống trùng `notice/<id>`: một lần gửi đã tới Resend nhưng lỗi trên đường về không sinh thêm email khi gửi lại.
- Các lần gửi lại được hẹn giờ trong bộ nhớ: backend khởi động lại thì tin đang chờ gửi lại ở nguyên trạng thái `FAILED`, và tin vừa lưu mà chưa kịp gửi ở lại `PENDING`. Sau một lần backend dừng đột ngột, kiểm hai trạng thái này.

### Chọn dịch vụ gửi thư

`MAIL_PROVIDER` chọn dịch vụ; mọi dịch vụ dùng chung `MAIL_FROM`.

| `MAIL_PROVIDER` | Biến riêng | Dùng khi |
| --- | --- | --- |
| `smtp` (mặc định) | `MAIL_HOST`, `MAIL_PORT`, `MAIL_SECURE`, `MAIL_USER`, `MAIL_PASS` | Mailpit ở local và trên dev, hoặc dịch vụ có SMTP (AWS SES SMTP, ...) |
| `resend` | `RESEND_API_KEY` (secret) | Gửi thư thật qua Resend |

- Chọn `resend` mà thiếu `RESEND_API_KEY` thì backend không khởi động, workflow deploy cũng báo lỗi trước khi deploy.
- Resend chỉ gửi từ domain đã xác minh (bản ghi SPF, DKIM trong DNS). Chưa có domain thì chỉ gửi được từ `onboarding@resend.dev` tới email chủ tài khoản Resend: đủ để thử ở local, không đủ cho người dùng thật.
- Bật trên một môi trường: GitHub Environment thêm secret `RESEND_API_KEY`, biến `MAIL_PROVIDER=resend` và `MAIL_FROM` thuộc domain đã xác minh, rồi deploy lại.
- Thêm dịch vụ khác (AWS SES API, GCP, ...): một lớp mới kế thừa `MailTransport` trong `finny_be/src/mail/`, một giá trị trong `EMailProvider`, biến riêng trong `env.schema.ts` và một nhánh trong `createMailTransport`. Phần gửi thông báo không phải sửa.

### Email mật khẩu tạm

Email ghi địa chỉ trang đăng nhập, dạng chữ, lấy từ `WEB_APP_URL`. Môi trường chưa đặt biến này thì email không có địa chỉ.

Email có mật khẩu tạm (tạo tài khoản, cấp lại, mở khóa, đổi email) chỉ gửi một lần và không bao giờ tự gửi lại, vì mật khẩu tạm không được lưu ở đâu ngoài email (FIN-04 QT-41). Gửi lỗi thì dòng thông báo ghi `FAILED` kèm lý do, màn hình báo cho quản trị viên, và quản trị viên bấm "Cấp mật khẩu tạm": việc đó sinh mật khẩu mới và một dòng thông báo mới.

## 10. Image cũ và dung lượng đĩa

Mỗi lần deploy kéo image của app về dưới một tag mới (mã commit). Image của các lần deploy trước phải được xoá, không thì đĩa máy chủ đầy dần và `docker compose pull` báo `no space left on device`.

Đầu mỗi lần deploy, trước khi kéo image mới, `_deploy.yml` chạy hai lệnh xoá:

- `docker image rm <image>:<tag>` cho từng tag cũ của hai image app, `<IMAGE_PREFIX>finny_be` và `<IMAGE_PREFIX>finny_fe`. Mỗi app giữ lại tối đa ba bản: bản đang chạy (đích của rollback), bản chạy ngay trước nó, và bản sắp deploy. Lệnh không dùng `-f`: image mà một container còn dùng thì Docker không xoá, và log ghi `could not remove the old image`.
- `docker image prune -f`: xoá image không còn tag nào.

Deploy không xoá image nào khác (`nginx`, `mailpit`, `postgres`, `redis`, image của stack khác trên cùng máy), không xoá container, volume hay file trong `backups/`.

"Bản chạy ngay trước" đọc từ `tags.env.prev` của lần deploy gần nhất. Lần đó dừng giữa chừng thì không biết được bản này, và chỉ bản đang chạy cùng bản sắp deploy được giữ.

Dọn xong, log có nhóm `Disk usage on the VM` (kết quả `df -h` và `docker system df`). Còn dưới 1024 MiB trống thì có thêm cảnh báo `The VM is low on disk space`. Deploy vẫn chạy tiếp, vì chưa kéo thì chưa biết image mới cần bao nhiêu chỗ; kéo hỏng thì không container nào bị thay ([mục 2](#2-khi-deploy-hỏng)).

**Cần một bản đã bị xoá khỏi máy chủ:** image vẫn nằm trên Artifact Registry. Ghi tag (mã commit) của bản đó vào `tags.env` rồi chạy `app up -d`, với hàm `app` ở [mục 4](#4-khôi-phục-database); Docker tự kéo image về.

**Kéo image vẫn báo hết chỗ sau khi đã dọn:** thứ chiếm đĩa không phải image của app. Deploy không dọn log của container (hai file compose không đặt giới hạn cho log), image và volume của stack khác, hay log của hệ điều hành. Xem trên máy chủ:

```bash
df -h /
docker system df -v                                             # dung lượng từng image, container, volume
sudo du -xh --max-depth=1 /var/lib /var/log | sort -h | tail -n 15
```

## 11. Yêu cầu với PostgreSQL

- Extension `unaccent`: migration `20261210090000_enable_unaccent` tự bật (`CREATE EXTENSION IF NOT EXISTS`). Tài khoản database chạy migration phải có quyền tạo extension; `unaccent` là extension tin cậy nên chủ database tạo được.
- ICU: danh sách người dùng sắp xếp họ tên theo `COLLATE "vi-x-icu"`, nên PostgreSQL phải được build kèm ICU. Image `postgres:17-alpine` đang dùng có sẵn.

## 12. Lưu tệp tải lên trên Cloud Storage

Backend lưu mọi tệp tải lên trong bucket `GCS_BUCKET`; không còn lưu trên ổ đĩa của máy chủ. Thiếu `GCS_BUCKET` thì backend không khởi động và `_deploy.yml` dừng trước khi đụng tới máy chủ. Backend dùng thông tin đăng nhập của máy (Application Default Credentials), không dùng file key. Trên VM, đó là service account gắn vào VM.

Test e2e không dùng bucket thật: `docker-compose.test.yml` (và `be-ci.yml`) chạy emulator `fake-gcs-server` ở cổng 54443, suite tự tạo bucket `finny-e2e` trước khi chạy. `GCS_API_ENDPOINT` chỉ đặt cho emulator này; ở mọi môi trường khác để trống.

Mỗi lời gọi tới bucket chờ tối đa `FILE_STORAGE_TIMEOUT_MS` (mặc định 60 giây) và không tự gửi lại. Tệp ghi dạng `application/octet-stream` với tên là khóa ngẫu nhiên; một khóa đã có thì không bị ghi đè.

Tệp chia thư mục theo loại tệp: khóa có dạng `<loại>/<uuid>`, loại lấy theo mục đích của tệp (`EStoredFilePurpose`) viết thường, nối bằng gạch ngang, ví dụ `fiscal-year-document/0b9e3f1a-….`. Giấy tờ ngân hàng của đề nghị tài khoản lương (FIN-01 QT-44.2) nằm ở `bank-document/`, tệp căn cứ kiêm nhiệm của pháp nhân ở `company-evidence/`. Tệp tải lên trước khi chia thư mục vẫn nằm ở gốc bucket và vẫn đọc, xóa được bình thường.

**Bật trên dev (bucket `finny-storage`, project `finny-hoanlong`):** backend dùng service account đang gắn vào VM, nên quyền vào bucket cấp cho chính tài khoản đó.

1. Xem service account và scope của VM:

   ```bash
   gcloud compute instances describe <tên-vm> --zone=<zone> \
     --project=finny-hoanlong --format="yaml(serviceAccounts)"
   ```

2. Nếu scope không có `cloud-platform`, `devstorage.read_write` hay `devstorage.full_control` (mặc định chỉ có `devstorage.read_only`), thêm quyền ghi Storage. Việc này cần dừng VM. `set-service-account` thay cả danh sách scope, nên phải giữ lại các scope đang có. Không đổi sang `cloud-platform` khi VM dùng service account mặc định của Compute Engine: tài khoản này thường có vai trò Editor của project.

   ```bash
   gcloud compute instances stop <tên-vm> --zone=<zone>
   gcloud compute instances set-service-account <tên-vm> --zone=<zone> \
     --service-account=<email ở bước 1> --scopes=<các scope đang có>,storage-rw
   gcloud compute instances start <tên-vm> --zone=<zone>
   ```

3. Cấp quyền trên bucket cho service account của VM. Backend cần tạo, đọc và xóa object (đọc khi người dùng tải tệp về; xóa khi job 02:00 dọn tệp không được gắn), nên quyền chỉ tải lên (Storage Object Creator) là không đủ:

   ```bash
   gcloud storage buckets add-iam-policy-binding gs://finny-storage \
     --member=serviceAccount:<email ở bước 1> --role=roles/storage.objectUser
   ```

   Thử trên VM: `gcloud storage cp`, `cat` rồi `rm` một tệp nhỏ ở `gs://finny-storage/`. Báo `403` khi ghi là thiếu scope; báo `403` ở mọi lệnh là bước này chưa đúng email.

4. Giữ bucket ở chế độ riêng tư: bật *Public access prevention* và *Uniform bucket-level access*. Backend đọc tệp rồi trả cho người dùng; không ai đọc thẳng từ bucket.

5. Chép tệp đang có trong volume `files` (bản backend trước còn lưu trên ổ đĩa) lên bucket, **trước** khi deploy bản chỉ dùng bucket. Nếu bỏ qua bước này, các tệp cũ sẽ không đọc được nữa:

   ```bash
   docker volume ls | grep files                       # tên volume, ví dụ app_files
   sudo gcloud storage cp --recursive --no-clobber \
     "/var/lib/docker/volumes/app_files/_data/*" gs://finny-storage/
   ```

6. Trong GitHub Environment `dev`, thêm variable `GCS_BUCKET=finny-storage`, rồi deploy lại. Thiếu variable này thì `_deploy.yml` dừng trước khi đụng tới máy chủ.

7. Thử tải một tệp ở màn Nguồn tiền hoặc Năm tài chính, rồi tải về lại. Lỗi quyền hoặc scope hiện trong log của container `be` với câu `The file storage did not keep an upload`.

Compose không còn gắn volume `files`, nhưng volume cũ trên máy chủ không tự mất. Xóa nó (`docker volume rm app_files`) khi đã kiểm tệp cũ đọc được từ bucket.

**Chạy backend trên máy dev:** chạy `gcloud auth application-default login` bằng tài khoản có quyền Storage Object User trên bucket, rồi đặt `GCS_BUCKET` và `GCS_PROJECT_ID=finny-hoanlong` trong `.env` của `finny_be`: ở máy dev, thông tin đăng nhập không kèm project. Không dùng bucket của dev cho dữ liệu thử nghiệm lâu dài.

## 13. Cập nhật dữ liệu nạp sẵn

Danh mục nạp sẵn (loại chứng từ, tài khoản...) do migration ghi vào database một lần. Khi đặc tả đổi một giá trị nạp sẵn, giá trị trong database được sửa bằng lệnh `node dist/seed-update.js`. Lệnh này không tự chạy khi deploy: người có quyền vào máy chủ dev chạy tay.

**Khi nào chạy:**

- Sau khi deploy một bản mà mô tả PR ghi "cần chạy cập nhật dữ liệu nạp sẵn". Chờ deploy báo thành công rồi mới chạy.
- Một lần ở mỗi môi trường mới, ngay sau cài đặt ban đầu ([mục 8](#8-cài-đặt-ban-đầu)).

Chạy thừa không hại gì: lệnh chỉ đổi dòng còn mang giá trị cũ, dòng nào đúng rồi thì để yên. Người dùng vẫn dùng Finny bình thường trong lúc lệnh chạy; ai đang mở biểu mẫu sửa dòng gắn, nghiệp vụ mẫu hoặc dòng tra mà lệnh vừa đổi thì bấm Lưu sẽ nhận câu dữ liệu đã đổi, phải tải lại.

**Lệnh làm gì:** mười bước, theo thứ tự.

| Bước | Đổi gì (trên database chưa ai sửa) |
| --- | --- |
| `pct-custom-form` | loại chứng từ PCT là mẫu tự thiết kế: 1 dòng |
| `account-attributes` | Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn của tài khoản: 33 dòng, thêm các tài khoản con người dùng đã mở dưới chúng |
| `account-chart-23-12` | Tính chất số dư của 1381, 1383, 3381, 3387; thêm tài khoản 5112, 5118, 215121, 215122: 8 dòng |
| `report-lines-23-12` | chỉ tiêu 411 của B01, dòng gắn tài khoản của B01, B02: 22 dòng |
| `sample-entries-23-12` | nghiệp vụ mẫu dùng 1111, 1121, 3341: 29 dòng |
| `cash-flow-mappings-23-12` | thêm dòng nối chỉ tiêu lưu chuyển tiền: 11 dòng |
| `misa-lookup-23-12` | tài khoản Finny của bảng tra tài khoản MISA cũ: 7 dòng (lần chạy thử đầu tiên chỉ báo 5, xem bước 2) |
| `linked-employee-names` | hồ sơ nhân viên đã nối tài khoản mà còn họ tên cũ thì lấy họ tên của tài khoản (TASK-1419). Số dòng tùy dữ liệu; chứng từ đã ghi giữ họ tên cũ |
| `hr-department-flag` | Bộ phận Nhân sự của Hoàn Long mang dấu Là Bộ phận Nhân sự: 0 hoặc 1 dòng |
| `walk-in-partner` | thêm đối tác dùng chung Khách lẻ, mã KHACH-LE, nguồn tạo Nạp sẵn (FIN-03 QT-37, TASK-1297): 1 dòng. Đã có người tự thêm mã này thì lệnh giữ nguyên và báo |

Bản có ba cột mới của tài khoản (US-13) lên mà chưa chạy lệnh thì màn Chỉ tiêu báo cáo chưa cho chọn Ngắn hạn, Dài hạn và cách lấy số từng tài khoản chi tiết. Danh bạ đối tác cũng chưa chặn việc bỏ tư cách Khách hàng, Nhà cung cấp của đối tác còn số dư (FIN-03 QT-26 e), vì tài khoản nào là phải thu, phải trả thì đọc ở cột Nguồn ngày đến hạn. Chạy lệnh ngay sau khi deploy.

Bản đọc Nguồn ngày đến hạn ở màn bút toán (TASK-1305) lên mà chưa chạy lệnh thì không dòng nào có ô Hạn thanh toán, kể cả dòng 131, 331. Ai lưu lại một bút toán đang có hạn trong lúc đó thì hạn đã lưu mất, và chạy lệnh sau không lấy lại được. Lệnh đã có từ bản US-13, nên ở môi trường đang chạy bản đó thì chạy lệnh **trước** khi deploy bản này.

**Các lệnh bên dưới viết cho môi trường `dev`**, chạy trong `~/app` trên máy chủ dev. Ở môi trường khác thì thay những phần sau, các bước và kết quả in ra giữ nguyên:

| Môi trường | Lệnh chạy thử | Sao lưu trước khi ghi |
| --- | --- | --- |
| `dev` | `docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env exec be node dist/seed-update.js` | `bash infra/backup-postgres.sh dev pre-seed-update` |
| chạy bằng `docker-compose.prod.yml` | `docker compose -f docker-compose.prod.yml exec be node dist/seed-update.js` (chỉ một tệp `.env`, không có `tags.env`) | Postgres nằm ngay trong tệp compose này nên không dùng được `infra/backup-postgres.sh`: `mkdir -p backups && docker compose -f docker-compose.prod.yml exec -T postgres pg_dump -U finny -Fc finny > backups/pre-seed-update.dump` |
| máy của lập trình viên, không có container backend | trong `finny_be`: `pnpm build && node dist/seed-update.js` (đọc `finny_be/.env`) | không cần |

### Bước 1: chạy thử

Vào máy chủ dev bằng tài khoản deploy, rồi chạy hai lệnh sau. Chạy thử chỉ xem, không ghi gì vào database.

```bash
cd ~/app
docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env exec be node dist/seed-update.js
```

Kết quả in ra có dạng:

```
CHẠY THỬ: chỉ xem, không ghi gì vào database.

Bước 1/10: pct-custom-form. Phiếu chuyển tiền (PCT) là mẫu tự thiết kế
  Sẽ đổi: Loại chứng từ PCT, ô Mẫu tự thiết kế: Không -> Có

Bước 2/10: account-attributes. Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn của tài khoản
  Sẽ đổi: Tài khoản 1281, Kỳ hạn: Không tách -> Tách, có Tương đương tiền; Nguồn ngày đến hạn: trống -> Danh sách tiền gửi có kỳ hạn
  ... (32 dòng nữa)

Bước 3/10: account-chart-23-12. Tính chất số dư của 1381, 1383, 3381, 3387; thêm 5112, 5118, 215121, 215122
  Sẽ đổi: Tài khoản 1381, Tính chất số dư: Lưỡng tính -> Dư Nợ
  ... (7 dòng nữa)
  Lưu ý: Kiểm trùng số hiệu: 5112, 5118, 215121, 215122 chưa trùng tài khoản nào

... (bước 4 đến 6)

Bước 7/10: misa-lookup-23-12. Tài khoản Finny của bảng tra tài khoản MISA cũ
  Sẽ đổi: Tài khoản MISA cũ 334, Tài khoản Finny: trống -> 3341
  ... (4 dòng nữa)
  Không tìm thấy: Tài khoản 5112, đích của dòng tra tài khoản MISA cũ 5112 (bước account-chart-23-12 thêm tài khoản này)
  Không tìm thấy: Tài khoản 5118, đích của dòng tra tài khoản MISA cũ 5118 (bước account-chart-23-12 thêm tài khoản này)

... (bước 8 đến 10)

TỔNG KẾT: sẽ đổi 110 dòng, giữ nguyên 0 dòng người dùng đã sửa, 0 dòng đã đúng, 2 dòng không tìm thấy, 0 dòng chưa đổi được. Chưa ghi gì. Muốn ghi: chạy lại lệnh này, thêm --apply --run-by "<họ tên người chạy>".
```

### Bước 2: đọc kết quả

Mỗi bước là một thay đổi. Dưới tên bước, mỗi dòng dữ liệu có một trong các nhãn sau. Dòng `TỔNG KẾT` cuối cùng đếm lại tất cả.

| Nhãn | Nghĩa là | Việc cần làm |
| --- | --- | --- |
| `Sẽ đổi` | dòng còn giá trị nạp sẵn cũ; bên trái mũi tên là giá trị đang có, bên phải là giá trị mới. Dòng bắt đầu bằng `thêm` là dòng lệnh thêm vào danh mục | sang bước 3 |
| `Đã đúng` | dòng đã có giá trị mới | không làm gì |
| `Giữ nguyên` | người dùng đã tự đặt giá trị này trên màn hình (kể cả chỉ sửa một ô), hoặc đã tự thêm đúng dòng lệnh định thêm; lệnh không ghi đè, không thêm trùng | xem "Khi có dòng Giữ nguyên" bên dưới |
| `Không tìm thấy` | database không có dòng này, có thể người dùng đã xóa, đổi mã, hoặc đổi tài khoản của dòng gắn. Riêng 5112, 5118 ở bước `misa-lookup-23-12` của lần chạy thử đầu tiên là bình thường: chạy thử không ghi nên hai tài khoản chưa có, chạy ghi thì đủ | báo đội phát triển nếu không rõ vì sao mất |
| `Lưu ý` | điều cần người xem. Có hai loại. Dòng ghi `không đổi` hoặc `Không thêm` là dòng chưa đổi được, vì tài khoản nó cần đang Ngừng dùng, đang Khóa ghi sổ, không có, hoặc đã có tài khoản con; tổng kết đếm riêng là `dòng chưa đổi được`. Các dòng còn lại chỉ để biết: kết quả kiểm trùng số hiệu, tài khoản đã có bút toán, tài khoản con của người dùng còn Tính chất số dư cũ | xem "Khi có dòng Lưu ý" bên dưới |
| `Dừng` | bước này không được ghi, lý do ở cùng dòng. Các bước sau vẫn chạy | xem "Khi một bước bị dừng" bên dưới |
| `LỖI`, `Chưa chạy` | một bước bị lỗi, các bước sau nó không chạy | xem "Khi lệnh báo lỗi" bên dưới |

Tổng kết ghi `không còn gì để đổi` thì dừng ở đây, không cần bước 3. Ghi `lần này không đổi dòng nào, nhưng vẫn còn việc chưa xong` cũng không cần bước 3, nhưng phải xử lý các dòng `Lưu ý`, `Dừng` rồi chạy lại từ bước 1.

### Bước 3: ghi vào database

Sao lưu trước, rồi chạy lại đúng lệnh trên, thêm `--apply` và họ tên của người đang chạy:

```bash
bash infra/backup-postgres.sh dev pre-seed-update
docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env exec be node dist/seed-update.js --apply --run-by "<họ tên người chạy>"
```

Các dòng `Sẽ đổi` nay ghi là `Đã đổi`. Mỗi dòng được đổi có một dòng nhật ký truy cập ghi giá trị trước, giá trị sau và họ tên người chạy. Thiếu `--run-by` thì lệnh dừng, in cách dùng và không ghi gì.

### Bước 4: kiểm lại

Chạy thử lần nữa (bước 1). Tổng kết phải ghi `không còn gì để đổi`:

```
Bước 1/10: pct-custom-form. Phiếu chuyển tiền (PCT) là mẫu tự thiết kế
  Đã đúng: Loại chứng từ PCT, ô Mẫu tự thiết kế đã là Có

... (bước 2 đến 9, mỗi dòng Đã đúng)

TỔNG KẾT: không còn gì để đổi. Giữ nguyên 0 dòng người dùng đã sửa, 111 dòng đã đúng, 0 dòng không tìm thấy, 0 dòng chưa đổi được.
```

Còn dòng chưa đổi được hoặc còn bước bị dừng thì tổng kết ghi `lần này không đổi dòng nào, nhưng vẫn còn việc chưa xong`: xử lý theo hai mục "Khi có dòng Lưu ý", "Khi một bước bị dừng". Còn dòng `Sẽ đổi` thì chép toàn bộ chữ in ra của cả hai lần chạy gửi đội phát triển.

### Khi có dòng Giữ nguyên

Đây không phải lỗi và không cần chạy lại. Giá trị đang có khác giá trị nạp sẵn cũ (với PCT: nhật ký có dòng người dùng tự đặt), nghĩa là có người đã sửa, nên lệnh để yên cả dòng. Chép dòng đó gửi đội phát triển để hỏi Kế toán trưởng: muốn giữ thì thôi, muốn dùng giá trị mới thì làm theo bảng này. Không sửa thẳng trong database.

| Dòng của | Ai sửa, ở đâu |
| --- | --- |
| Loại chứng từ PCT | Kế toán trưởng: Danh mục, Loại chứng từ, Sửa, ô Mẫu tự thiết kế |
| Dòng gắn tài khoản | Kế toán trưởng: Danh mục, Chỉ tiêu báo cáo, Sửa dòng gắn. Dòng nạp sẵn không xóa được và không chuyển sang chỉ tiêu khác được: cần chuyển thì báo đội phát triển |
| Nghiệp vụ mẫu | Kế toán trưởng: Danh mục, Nghiệp vụ mẫu, Sửa |
| Dòng nối | Kế toán trưởng: Danh mục, Nối lưu chuyển tiền, Sửa chỉ tiêu của dòng |
| Bảng tra tài khoản MISA cũ | Kế toán trưởng: Danh mục, Bảng tra tài khoản MISA cũ, Sửa |
| Tài khoản (Tính chất số dư, Kỳ hạn, Lấy số từng tài khoản chi tiết, Nguồn ngày đến hạn; tài khoản tự thêm trùng số hiệu mới) | báo đội phát triển: màn Hệ thống tài khoản không sửa được các ô này |

### Khi có dòng Lưu ý

- **Dòng `không đổi`, `Không thêm`:** chép gửi Kế toán trưởng. Tài khoản nêu trong dòng đang Ngừng dùng thì bấm Dùng lại ở màn Hệ thống tài khoản, rồi chạy lại lệnh. Không muốn dùng lại, hoặc tài khoản đã có tài khoản con, đang Khóa ghi sổ, thì Kế toán trưởng chọn tài khoản khác cho dòng đó ở màn Nghiệp vụ mẫu hoặc Bảng tra tài khoản MISA cũ; lần chạy sau dòng này thành `Giữ nguyên`.
- **Tài khoản con giữ Tính chất số dư đang có:** chép gửi Kế toán trưởng xem có đúng ý không. Ô này không sửa được trên màn hình: cần đổi thì báo đội phát triển.
- **Tài khoản đã có bút toán, `Kiểm trùng số hiệu`:** chỉ để biết, không phải làm gì.

### Khi một bước bị dừng

Hiện chỉ bước `account-chart-23-12` có thể dừng: một pháp nhân đã có tài khoản riêng mang số hiệu 5112, 5118, 215121 hoặc 215122. Bước đó không ghi gì, kể cả phần không trùng; các bước khác đã ghi thì giữ. Lệnh kết thúc với mã lỗi 1 và dòng `TỔNG KẾT` ghi `CÓ BƯỚC BỊ DỪNG`.

Chép dòng `Dừng` gửi Kế toán trưởng và đội phát triển. Số hiệu của tài khoản không đổi được và Ngừng dùng vẫn còn trùng, nên phải xóa tài khoản riêng đó ở màn Hệ thống tài khoản. Chỉ xóa được khi tài khoản chưa có bút toán, chưa có tài khoản con và chưa danh mục nào dùng; không xóa được thì báo đội phát triển. Xóa xong thì chạy lại đúng lệnh vừa chạy: bước bị dừng được ghi, bước `misa-lookup-23-12` ghi nốt các dòng còn chờ tài khoản, các bước khác chỉ báo `Đã đúng`.

### Khi lệnh báo lỗi

Mỗi bước hoặc ghi trọn, hoặc không ghi gì. Gặp lỗi thì lệnh dừng ngay, và dòng `TỔNG KẾT` nói rõ ba nhóm: bước đã xong (đã ghi, giữ nguyên trong database), bước lỗi (không ghi gì), bước chưa chạy.

**Chạy lại an toàn:** bước đã xong sẽ chỉ báo `Đã đúng`, không bị đổi lần nữa.

| Chữ in ra | Việc cần làm |
| --- | --- |
| `LỖI: không khởi động được lệnh` | chưa ghi gì. Thường do Postgres không chạy: xem `docker ps`, chờ container chạy lại rồi chạy lại lệnh |
| `Lệnh không hiểu tham số` | chưa ghi gì. Gõ lại đúng lệnh ở bước 1 hoặc bước 3 |
| `LỖI` có chữ `sổ đang bận` | có người đang ghi sổ hoặc lưu đúng dòng bước cần, quá 5 giây. Chờ ít phút rồi chạy lại đúng lệnh vừa chạy |
| `LỖI` có chữ `Thiếu tệp nạp sẵn` | bản đang chạy thiếu tệp. Báo đội phát triển, không tự chép tệp vào container |
| `TỔNG KẾT: DỪNG VÌ LỖI` | chạy lại đúng lệnh vừa chạy một lần: lỗi có thể do có người đang lưu cùng dòng đó. Vẫn lỗi thì chép toàn bộ chữ in ra gửi đội phát triển |
| `service "be" is not running` | backend chưa chạy, lệnh chưa bắt đầu. Xem [mục 2](#2-khi-deploy-hỏng) |
| `Cannot find module` có `seed-update.js` | bản đang chạy cũ hơn lệnh này. Deploy bản mới rồi chạy lại |

Không cần khôi phục database khi lệnh báo lỗi. Bản sao lưu `pre-seed-update` chỉ để phòng khi ghi xong mới thấy giá trị mới không đúng.

### Thêm một bước mới (dành cho người viết code)

- Viết một tệp trong `finny_be/src/modules/seed-update/steps/`, thêm vào `SEED_UPDATE_STEPS`, viết test đơn vị cạnh tệp và test e2e trong `finny_be/test/seed-update-*.e2e-spec.ts`. Không xóa bước đã chạy: môi trường khác có thể chưa chạy nó.
- Tệp nạp sẵn bản mới nằm trong thư mục riêng theo ngày của `finny_be/prisma/seed-data/`. Tệp cũ giữ nguyên từng byte vì migration đã merge sinh ra từ chúng; bước đọc cả hai bản (`readOldSeedRows`, `readNewSeedRows`) để biết dòng nào người dùng đã sửa.
- Dòng còn đúng mọi giá trị cũ ở các ô cần đổi thì đổi, đã đúng giá trị mới thì thôi, còn lại giữ nguyên cả dòng (`planSeedRow`). Dòng cần thêm phải tự tìm dòng trùng trước. Dòng cần đổi mà chưa đổi được thì đưa vào `pending` kèm lý do, không đưa vào `notes`: tổng kết đếm theo đó.
- Bước cần giữ một dòng thì chỉ giữ khi `isWriting`, và hỏi sổ qua `readBooks` sau khi đã giữ. Cả bước có 8 giây.
- Bước `cash-flow-mappings-413` đã viết và test nhưng cố ý chưa nằm trong danh sách: chờ TASK-1306.

## 14. Lệnh quản trị theo văn bản

Lệnh do đội phát triển chạy tay trên máy chủ, theo một văn bản giấy do Tổng giám đốc ký (FIN-01 QT-48, QT-48a, QT-48b, Bảng 3.4). Lệnh làm được bốn trong năm việc của QT-48a; việc đổi email chưa có.

| `--job` | Việc | Dùng khi |
| --- | --- | --- |
| `unlock` | mở khóa tài khoản quản trị viên | tài khoản bị Tổng giám đốc **khóa khẩn** (cách duy nhất để mở), hoặc pháp nhân không còn quản trị viên nào mở khóa được trên màn hình |
| `reissue-password` | cấp lại mật khẩu tạm cho quản trị viên | quản trị viên quên mật khẩu và không còn quản trị viên nào khác cấp lại được |
| `grant-admin` | giao quyền quản trị | pháp nhân không còn quản trị viên nào đăng nhập được |
| `assign-ceo` | gán vai trò Tổng giám đốc | gán Tổng giám đốc sau khi cài đặt: không làm được trên màn hình |

Ví dụ viết cho môi trường `dev`, chạy trong `~/app`. Môi trường chạy bằng `docker-compose.prod.yml` thì thay phần đầu bằng `docker compose -f docker-compose.prod.yml exec be`.

```bash
docker compose -f docker-compose.dev.yml --env-file .env --env-file tags.env exec be node dist/admin-command.js --job unlock \
  --run-by "Họ tên người chạy lệnh" --signed-by "Họ tên Tổng giám đốc ký" \
  --document-no "12/2027" --document-date 2027-01-04 \
  --email quantri@mindra.vn --company MDR
```

Các việc khác giữ nguyên phần đầu và các tham số của văn bản, chỉ thay phần dưới:

```bash
--job reissue-password --email quantri@mindra.vn --company MDR --admins-unavailable forgot-password
--job grant-admin --email chienluoc@hoanlong.vn --company MDR --remove-role HL:ACCOUNTANT
--job grant-admin --email nguoi.moi@mindra.vn --name "Họ tên người mới" --company MDR
--job assign-ceo --email giamdoc@mindra.vn --company HL --company MDR
```

| Tham số | Nhập gì |
| --- | --- |
| `--job` | việc cần làm, một trong bốn việc ở trên |
| `--run-by`, `--signed-by` | họ tên người chạy lệnh và người ký; không ai trong hai người được trùng họ tên với người được giao |
| `--document-no`, `--document-date` | số và ngày văn bản; ngày viết `YYYY-MM-DD` |
| `--email` | email của người được giao |
| `--company` | mã pháp nhân ghi trong văn bản, đúng chữ hoa chữ thường; nhiều pháp nhân thì lặp lại tham số |
| `--admins-unavailable` | chỉ nhập khi văn bản ghi rõ quản trị viên quên mật khẩu (`forgot-password`) hoặc vắng mặt dài (`long-absence`). Không cần khi mở khóa tài khoản bị khóa khẩn và khi gán Tổng giám đốc |
| `--name` | chỉ cho `grant-admin`: họ tên người được giao khi người đó chưa có tài khoản, lệnh sẽ thêm tài khoản. Email đã có tài khoản thì lệnh dùng họ tên của tài khoản và bỏ qua tham số này |
| `--remove-role` | chỉ cho `grant-admin`, `assign-ceo`: vai trò cần gỡ, viết `<mã pháp nhân>:<vai trò>`, mỗi vai trò lặp lại một lần. Vai trò: `REQUESTER` (Người lập phiếu), `ACCOUNTANT` (Kế toán), `CHIEF_ACCOUNTANT` (Kế toán trưởng), `MANAGER` (Quản lý), `CEO` (Tổng giám đốc), `COMPANY_ADMIN` (Quản trị), `REPORT_VIEWER` (Xem báo cáo), `CASHIER` (Thủ quỹ), `HR` (Nhân sự) |

- **Trước khi chạy**, đối chiếu bản giấy: người ký có đúng là Tổng giám đốc theo QT-48a a không, họ tên và email người được giao có cùng một người không. Lệnh không kiểm hai việc này.
- **Khi xong**, mọi phiên của người được giao kết thúc, mọi Tổng giám đốc đang hoạt động nhận thông báo, nhật ký ghi người chạy và văn bản. Mật khẩu tạm mới (hạn 24 giờ) chỉ đi qua email, cửa sổ lệnh không hiện.
- **Giao quyền quản trị** còn khóa tài khoản còn mở của người giữ vai trò Quản trị ở pháp nhân đó mà đã nghỉ việc. Quản trị viên vắng mặt dài không bị khóa và vẫn giữ vai trò. Pháp nhân đang ngừng hoạt động vẫn giao được và vẫn ngừng hoạt động.
- **Mỗi số văn bản dùng được một lần**, không phân biệt chữ hoa, chữ thường và khoảng trắng. Lệnh dừng thì số đó chưa bị dùng: sửa đầu vào rồi chạy lại cùng số được. Các lần đã chạy xong nằm ở bảng `admin_command_runs`.

| Mã thoát | Nghĩa là | Việc cần làm |
| --- | --- | --- |
| 0 | đã làm xong, mọi email đã gửi | không có |
| 1 | lệnh dừng, không đổi gì; lý do hiện ở cửa sổ lệnh | sửa đầu vào, hoặc xin văn bản đúng |
| 2 | **đã làm xong**, số văn bản đã dùng, nhưng có email không gửi được | xem dòng hiện ra và làm theo các mục dưới. Không chạy lại cùng số văn bản |

**"Chưa gửi được mật khẩu tạm tới ..."**: việc đã làm xong, nhưng mật khẩu tạm không tới nơi và không có ở đâu khác; hệ thống không tự gửi lại. Sửa cấu hình thư ([mục 9](#9-gửi-email-thông-báo)), rồi:

- Còn quản trị viên khác đang hoạt động: người đó mở trang chi tiết của tài khoản và bấm **Cấp mật khẩu tạm**.
- Không còn ai: cần một văn bản mới của Tổng giám đốc, chạy `--job reissue-password`.

**"... control notice(s) to the general directors could NOT be mailed"**: người được giao không bị ảnh hưởng. Tự báo cho các Tổng giám đốc; dòng tin lỗi nằm trong `notification_outbox` (`kind = CONTROL_ADMIN_COMMAND`, `status = FAILED`).

**"... other notice(s) could NOT be mailed"**: tin cho người khác, ví dụ quản trị viên cũ vừa bị khóa hay người phụ trách nguồn tiền. Xem dòng `FAILED` trong `notification_outbox` rồi tự báo.

## 15. Tiến trình đọc tệp Excel

Backend đọc nội dung tệp Excel tải lên trong một tiến trình con, mỗi lúc một tệp (`finny_be/src/storage/workbook-reader.ts`). Tệp cố ý làm cho phình ra hoặc treo thì chỉ tiến trình con bị dừng, backend chạy tiếp.

**Bộ nhớ.** Tiến trình con dùng bộ nhớ riêng, ngoài phần backend đang dùng. Đo trên máy của lập trình viên:

| Tệp | Bộ nhớ cao nhất | Thời gian |
| --- | --- | --- |
| 10.000 dòng, 19 cột | 110 đến 180 MB | 0,2 giây |
| 10 MB, từ 76.000 đến 150.000 dòng | 700 đến 750 MB | 1 đến 2 giây |

Vì vậy khi backend đang chạy, máy chủ cần còn trống ít nhất 800 MB. Tiến trình con nằm trong container của backend: nếu đặt giới hạn bộ nhớ cho container đó thì cộng thêm phần này.

**Kiểm một bản build.** Khi test, tiến trình con chạy từ mã nguồn; trên máy chủ nó chạy từ `dist`. Lệnh dưới đây đọc một tệp mẫu bằng bản đã build: đọc đúng thì thoát mã 0, sai thì thoát mã 1 và in lý do.

```bash
pnpm --filter finny-be build && pnpm --filter finny-be check-build   # bản build tại máy; CI chạy ở job build
docker run --rm <image backend> node dist/check-build.js             # trong image; CI chưa chạy
```
