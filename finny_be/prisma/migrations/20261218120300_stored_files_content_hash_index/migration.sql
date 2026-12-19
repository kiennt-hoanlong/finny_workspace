-- FIN-21 QT-16: an upload names a file of the same content the company already keeps. The lookup
-- reads by company and SHA-256; an index only, the previous backend runs on it unchanged.
CREATE INDEX "stored_files_companyId_contentHash_idx" ON "stored_files"("companyId", "contentHash");
