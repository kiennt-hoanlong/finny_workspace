-- FIN-04 UC-02: a press on a header sorts the notices by the name of the recipient, or by the title,
-- as Vietnamese does ("Đỗ" before "Em"). The image of the database compares text by its bytes, so the
-- two columns take the collation of ICU, the one the list of users sorts by. The data stays as it
-- is; the trigram index of "title" is built again with the column. The previous backend reads and
-- writes both columns as before.

-- AlterTable
ALTER TABLE "notices"
  ALTER COLUMN "recipientName" TYPE TEXT COLLATE "vi-x-icu",
  ALTER COLUMN "title" TYPE VARCHAR(255) COLLATE "vi-x-icu";
