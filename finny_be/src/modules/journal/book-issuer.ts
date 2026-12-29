import { IAuthUser } from '../../common/interfaces/auth-user.interface';
import { PrismaService } from '../../database/prisma.service';
import { workingCompanyOf } from '../accounts/account-reads.service';

/** The names the head of a file or of a print of the books says: whose books, and who made it. */
export interface IBookIssuer {
  companyId: string;
  companyName: string;
  userName: string;
}

export const readBookIssuer = async (
  prisma: PrismaService,
  user: IAuthUser,
): Promise<IBookIssuer> => {
  const companyId = workingCompanyOf(user);
  const [company, issuer] = await Promise.all([
    prisma.company.findUniqueOrThrow({ where: { id: companyId }, select: { name: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true } }),
  ]);
  return { companyId, companyName: company.name, userName: issuer.name };
};
