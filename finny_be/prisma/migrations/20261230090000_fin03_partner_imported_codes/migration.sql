-- FIN-03 QT-22 b: "Dùng đối tác này" for a row of an Excel file keeps the code of the row as an old
-- code of the partner chosen, taken off by hand once the choice was a mistake (UC 4.3 step 7): the
-- row then stays with "removedAt", for the next automatic code to count (QT-02 c). Only a new table:
-- the previous backend goes on without it.

-- CreateTable
CREATE TABLE "partner_imported_codes" (
    "code" TEXT NOT NULL,
    "partnerId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "partner_imported_codes_pkey" PRIMARY KEY ("code")
);

-- CreateIndex
CREATE INDEX "partner_imported_codes_partnerId_idx" ON "partner_imported_codes"("partnerId");

-- AddForeignKey
ALTER TABLE "partner_imported_codes" ADD CONSTRAINT "partner_imported_codes_partnerId_fkey" FOREIGN KEY ("partnerId") REFERENCES "partners"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partner_imported_codes" ADD CONSTRAINT "partner_imported_codes_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
