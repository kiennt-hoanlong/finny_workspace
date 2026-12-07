import { Role } from '@prisma/client';

export interface IAuthUser {
  id: string;
  email: string;
  role: Role;
}

export interface IJwtPayload {
  sub: string;
  email: string;
  role: Role;
}
