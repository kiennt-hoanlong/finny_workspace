-- AlterTable
ALTER TABLE "misa_accounts" ADD COLUMN     "editedAt" TIMESTAMP(3),
ADD COLUMN     "editedById" TEXT,
ADD COLUMN     "finnyAccountId" TEXT;

-- AddForeignKey
ALTER TABLE "misa_accounts" ADD CONSTRAINT "misa_accounts_finnyAccountId_fkey" FOREIGN KEY ("finnyAccountId") REFERENCES "accounts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "misa_accounts" ADD CONSTRAINT "misa_accounts_editedById_fkey" FOREIGN KEY ("editedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Not expressible in schema.prisma.

-- FIN-02 UC 4.6: who changed a row and when are known together, or not at all (QT-30 e).
ALTER TABLE "misa_accounts" ADD CONSTRAINT "misa_accounts_edit_check"
    CHECK (("editedById" IS NULL) = ("editedAt" IS NULL));
