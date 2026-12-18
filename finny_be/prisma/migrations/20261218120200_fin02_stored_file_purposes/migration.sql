-- FIN-02 and FIN-21: the purposes of the files a fiscal year, a cash source and a request to the
-- CEO take (FIN-13 model: a route attaches only files of its own purpose). Adding values only.
ALTER TYPE "StoredFilePurpose" ADD VALUE 'FISCAL_YEAR_DOCUMENT';
ALTER TYPE "StoredFilePurpose" ADD VALUE 'CASH_SOURCE_CONFIRMATION';
ALTER TYPE "StoredFilePurpose" ADD VALUE 'APPROVAL_EVIDENCE';
