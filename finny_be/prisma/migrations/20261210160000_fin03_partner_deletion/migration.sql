-- FIN-03 UC 4.8: a deleted partner keeps its row, which holds its codes (QT-12 d). Only adds: the
-- backend before this one never deletes a partner, so it never meets a row with the column set.
ALTER TABLE "partners" ADD COLUMN "deletedAt" TIMESTAMP(3);
