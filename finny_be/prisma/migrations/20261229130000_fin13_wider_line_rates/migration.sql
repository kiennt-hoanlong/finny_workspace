-- FIN-13: the rate of a line is its dong over its foreign amount, which may be as small as 0.01.
-- Only the precision grows: no row is written again, and the previous backend reads both columns.
ALTER TABLE "journal_entry_lines"
  ALTER COLUMN "lineExchangeRate" SET DATA TYPE DECIMAL(24,6),
  ALTER COLUMN "suggestedBookRate" SET DATA TYPE DECIMAL(24,6);
