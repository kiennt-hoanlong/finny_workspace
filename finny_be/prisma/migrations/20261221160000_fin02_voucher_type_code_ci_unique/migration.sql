-- QT-43 a: a voucher type code is unique ignoring case and surrounding spaces. The check of 3a
-- reads the same expression; this index keeps two saves at once from both passing it.
CREATE UNIQUE INDEX "voucher_types_code_ci_key" ON "voucher_types" (upper(btrim("code")));
