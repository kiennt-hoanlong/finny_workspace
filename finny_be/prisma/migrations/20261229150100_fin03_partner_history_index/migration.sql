-- "Lịch sử thay đổi" of a partner (FIN-03 UC 4.3 step 3) also shows its bank accounts, its aliases
-- and what the companies set for it. A line about one of these names the partner in its values
-- only, and a record deleted since is found nowhere else. The read uses the same expression and the
-- same kinds of record (`PartnerHistoryService`).
CREATE INDEX "audit_logs_partner_child_idx"
  ON "audit_logs" ((COALESCE("after" ->> 'partnerId', "before" ->> 'partnerId')))
  WHERE "objectType" IN ('PARTNER_BANK_ACCOUNT', 'PARTNER_ALIAS', 'PARTNER_COMPANY_SETTING');
