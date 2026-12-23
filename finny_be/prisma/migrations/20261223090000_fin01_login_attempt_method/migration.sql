-- FIN-01 QT-06 a, e: a login attempt keeps how the person signed in. The attempts already there
-- were all made with an email and a password. The default is a constant, so the table is not
-- rewritten, and it stays: the previous backend, which does not know the column, keeps recording.
-- LARK is written by nothing yet: that login comes with FIN-04.

-- CreateEnum
CREATE TYPE "LoginMethod" AS ENUM ('PASSWORD', 'LARK');

-- AlterTable
ALTER TABLE "login_attempts" ADD COLUMN     "method" "LoginMethod" NOT NULL DEFAULT 'PASSWORD';
