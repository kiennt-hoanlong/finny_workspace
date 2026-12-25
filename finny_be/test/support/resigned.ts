import { EApiErrorCode, ECompanyStatus, IWorkingCompany } from '@finny/shared';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { HttpAdapterHost, MetadataScanner, ModulesContainer } from '@nestjs/core';
import { CompanyRole, EmployeeStatus, Prisma, User } from '@prisma/client';
import { z } from 'zod';
import {
  PERMISSION_KEY,
  SERVICE_PERMISSION_KEY,
} from '../../src/common/decorators/require-permission.decorator';
import { createEmployee, createUser, grantRole, signIn } from './actors';
import { IApi, IReply } from './api';
import { ITestApp } from './app';
import { tokenPairSchema } from './schemas';

/** What a request outside the routes left to them answers to someone who resigned everywhere. */
export const PROFILE_ONLY = [403, EApiErrorCode.ResignedProfileOnly];

export const answerOf = ({ status, code }: IReply): [number, string | undefined] => [status, code];

export interface IOpenedSession {
  id: string;
  token: string;
  refreshToken: string;
}

/** Someone with a working employee record at the company, their default one, and `role` there. */
export const createEmployed = async (
  app: ITestApp,
  company: IWorkingCompany,
  role: CompanyRole = CompanyRole.COMPANY_ADMIN,
  data: Partial<Prisma.UserUncheckedCreateInput> = {},
): Promise<User> => {
  const user = await createUser(app, { defaultCompanyId: company.id, ...data });
  await grantRole(app, user.id, company.id, role);
  await createEmployee(app, user.id, company.id);
  return user;
};

/**
 * Ends the employee records of a user, at one company or at all of them, as the first phase of the
 * 00:00 job does: the account stays open (QT-43.6), and so do its sessions.
 */
export const resign = async (
  app: ITestApp,
  userId: string,
  { companyId }: { companyId?: string } = {},
): Promise<void> => {
  await app.prisma.employee.updateMany({
    where: { userId, companyId },
    data: {
      status: EmployeeStatus.RESIGNED,
      resignationDate: new Date('2026-12-24'),
      resignationProcessedAt: new Date(),
    },
  });
};

/** A record works again (QT-23.4 d). */
export const rehire = async (
  app: ITestApp,
  userId: string,
  { id: companyId }: IWorkingCompany,
): Promise<void> => {
  await app.prisma.employee.updateMany({
    where: { userId, companyId },
    data: { status: EmployeeStatus.ACTIVE, resignationDate: null, resignationProcessedAt: null },
  });
};

export const deactivate = async (app: ITestApp, { id }: IWorkingCompany): Promise<void> => {
  await app.prisma.company.update({ where: { id }, data: { status: ECompanyStatus.Inactive } });
};

const sessionIdSchema = z.object({ sid: z.uuid() });

/** Signs in and answers the session, by the id its token carries. */
export const openSessionOf = async (
  app: ITestApp,
  { email }: Pick<User, 'email'>,
  ip?: string,
): Promise<IOpenedSession> => {
  const reply = await signIn(app, email, { ip });
  if (reply.status !== 200) {
    throw new Error(`login of ${email} answered ${reply.status}: ${JSON.stringify(reply.body)}`);
  }
  const { accessToken: token, refreshToken } = tokenPairSchema.parse(reply.data);
  const claims: unknown = JSON.parse(
    Buffer.from(token.split('.')[1] ?? '', 'base64url').toString('utf8'),
  );
  return { id: sessionIdSchema.parse(claims).sid, token, refreshToken };
};

export interface IAppRoute {
  method: keyof IApi;
  /** From the root, parameters as declared: `/api/v1/users/:id`. */
  path: string;
}

const METHODS = ['get', 'post', 'patch', 'put', 'delete'] as const satisfies (keyof IApi)[];

interface IRouterLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/**
 * Every route the running application answers, read from its router: nothing is listed by hand.
 * The middleware of the modules sits in the router too, under every method at once; a handler that
 * did the same would be left out here, and show as one missing from `listDeclaredHandlers`.
 */
export const listRoutes = (app: ITestApp): IAppRoute[] => {
  const server = app
    .get(HttpAdapterHost)
    .httpAdapter.getInstance<{ router: { stack: IRouterLayer[] } }>();
  return server.router.stack.flatMap(({ route }) => {
    const declared = Object.keys(route?.methods ?? {});
    if (!route || declared.length > METHODS.length) {
      return [];
    }
    return declared.map((name) => {
      const method = METHODS.find((known) => known === name);
      if (!method) {
        throw new Error(`${route.path} answers ${name}, which the suite cannot call`);
      }
      return { method, path: route.path };
    });
  });
};

/** A handler as its controller declares it, counted apart from the router to check the list above. */
export interface IDeclaredHandler {
  name: string;
  method: string;
  needsPermission: boolean;
}

export const listDeclaredHandlers = (app: ITestApp): IDeclaredHandler[] => {
  const scanner = new MetadataScanner();
  return [...app.get(ModulesContainer).values()]
    .flatMap((module) => [...module.controllers.values()])
    .flatMap(({ metatype }) => {
      if (typeof metatype !== 'function') {
        return [];
      }
      const prototype = metatype.prototype as Record<string, object>;
      return scanner.getAllMethodNames(prototype).flatMap((key) => {
        const handler = prototype[key];
        if (!handler || !Reflect.hasMetadata(PATH_METADATA, handler)) {
          return [];
        }
        const paths = [Reflect.getMetadata(PATH_METADATA, handler) as string | string[]].flat();
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod;
        return paths.map(() => ({
          name: `${metatype.name}.${key}`,
          method: RequestMethod[method].toLowerCase(),
          needsPermission:
            Reflect.hasMetadata(PERMISSION_KEY, handler) ||
            Reflect.hasMetadata(SERVICE_PERMISSION_KEY, handler) ||
            Reflect.hasMetadata(PERMISSION_KEY, metatype),
        }));
      });
    });
};
