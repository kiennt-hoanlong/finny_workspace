import { HttpStatus, INestApplication } from '@nestjs/common';
import { HTTP_CODE_METADATA } from '@nestjs/common/constants';
import {
  DocumentBuilder,
  getSchemaPath,
  OpenAPIObject,
  OperationObject,
  ReferenceObject,
  SchemaObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import { ApiErrorResponseDto } from './common/swagger/api-error-response.dto';
import { PaginationMetaDto } from './common/swagger/pagination-meta.dto';
import { AuthController } from './modules/auth/auth.controller';
import { AuthService } from './modules/auth/auth.service';
import { LarkOpenService } from './modules/auth/lark-open.service';
import { PasswordChangeService } from './modules/auth/password-change.service';
import { BanksController } from './modules/banks/banks.controller';
import { BanksService } from './modules/banks/banks.service';
import { CompaniesController } from './modules/companies/companies.controller';
import { CompanyCreationService } from './modules/companies/company-creation.service';
import { CompanyDirectoryService } from './modules/companies/company-directory.service';
import { CompanyEditsService } from './modules/companies/company-edits.service';
import { CompanyEvidenceFilesService } from './modules/companies/company-evidence-files.service';
import { CompanyEvidenceUploadsService } from './modules/companies/company-evidence-uploads.service';
import { CompanyStatusService } from './modules/companies/company-status.service';
import { DepartmentStatusService } from './modules/departments/department-status.service';
import { DepartmentTreeService } from './modules/departments/department-tree.service';
import { DepartmentWritesService } from './modules/departments/department-writes.service';
import { DepartmentsController } from './modules/departments/departments.controller';
import { EmployeeLifecycleService } from './modules/employees/employee-lifecycle.service';
import { EmployeeReadsService } from './modules/employees/employee-reads.service';
import { EmployeeWritesService } from './modules/employees/employee-writes.service';
import { EmployeesController } from './modules/employees/employees.controller';
import { BankDocumentsService } from './modules/employees/payroll/bank-documents.service';
import { MyPayrollRequestsController } from './modules/employees/payroll/my-payroll-requests.controller';
import { MyPayrollRequestsService } from './modules/employees/payroll/my-payroll-requests.service';
import { PayrollRequestDecisionsService } from './modules/employees/payroll/payroll-request-decisions.service';
import { PayrollRequestReadsService } from './modules/employees/payroll/payroll-request-reads.service';
import { PayrollRequestSubmissionsService } from './modules/employees/payroll/payroll-request-submissions.service';
import { PayrollRequestsController } from './modules/employees/payroll/payroll-requests.controller';
import { PriorLeaverWritesService } from './modules/employees/prior-leaver-writes.service';
import { LarkLinkingService } from './modules/lark-links/lark-linking.service';
import { LarkLinksController } from './modules/lark-links/lark-links.controller';
import { InternalCompaniesController } from './modules/partners/internal-companies.controller';
import { PartnerAccessService } from './modules/partners/partner-access.service';
import { PartnerBalancesService } from './modules/partners/partner-balances.service';
import { PartnerBankAccountsController } from './modules/partners/partner-bank-accounts.controller';
import { PartnerBankAccountsService } from './modules/partners/partner-bank-accounts.service';
import {
  PartnerCodeChangeRequestsController,
  PartnerCodeChangesController,
} from './modules/partners/partner-code-changes.controller';
import { PartnerCodeChangesService } from './modules/partners/partner-code-changes.service';
import { PartnerDuplicateHintsService } from './modules/partners/partner-duplicate-hints.service';
import { PartnerGroupsController } from './modules/partners/partner-groups.controller';
import { PartnerGroupsService } from './modules/partners/partner-groups.service';
import {
  PartnerImportRowsController,
  PartnerImportsController,
} from './modules/partners/partner-imports.controller';
import { PartnerImportsService } from './modules/partners/partner-imports.service';
import { PartnerMergeSuggestionsController } from './modules/partners/partner-merge-suggestions.controller';
import { PartnerMergeSuggestionsService } from './modules/partners/partner-merge-suggestions.service';
import { PartnersController } from './modules/partners/partners.controller';
import { PartnersService } from './modules/partners/partners.service';
import { ProfileController } from './modules/profile/profile.controller';
import { ProfileService } from './modules/profile/profile.service';
import { NoticeOpeningService } from './modules/sent-notices/notice-opening.service';
import { NoticeResendService } from './modules/sent-notices/notice-resend.service';
import { NoticeWarningsService } from './modules/sent-notices/notice-warnings.service';
import { SentNoticesController } from './modules/sent-notices/sent-notices.controller';
import { SentNoticesService } from './modules/sent-notices/sent-notices.service';
import { UserAccountsService } from './modules/users/user-accounts.service';
import { UserDirectoryService } from './modules/users/user-directory.service';
import { UserEditsService } from './modules/users/user-edits.service';
import { UserHistoryService } from './modules/users/user-history.service';
import { UserLocksService } from './modules/users/user-locks.service';
import { UsersController } from './modules/users/users.controller';

const CONTROLLERS = [
  AuthController,
  SentNoticesController,
  LarkLinksController,
  UsersController,
  PartnersController,
  PartnerGroupsController,
  PartnerBankAccountsController,
  PartnerMergeSuggestionsController,
  PartnerCodeChangeRequestsController,
  PartnerCodeChangesController,
  PartnerImportsController,
  PartnerImportRowsController,
  InternalCompaniesController,
  BanksController,
  ProfileController,
  CompaniesController,
  DepartmentsController,
  EmployeesController,
  PayrollRequestsController,
  MyPayrollRequestsController,
];
const SERVICES = [
  AuthService,
  LarkOpenService,
  SentNoticesService,
  NoticeResendService,
  NoticeWarningsService,
  NoticeOpeningService,
  LarkLinkingService,
  UserDirectoryService,
  UserAccountsService,
  UserEditsService,
  UserHistoryService,
  UserLocksService,
  PartnersService,
  PartnerGroupsService,
  PartnerBankAccountsService,
  PartnerMergeSuggestionsService,
  PartnerCodeChangesService,
  PartnerImportsService,
  PartnerBalancesService,
  PartnerDuplicateHintsService,
  PartnerAccessService,
  BanksService,
  PasswordChangeService,
  ProfileService,
  CompanyDirectoryService,
  CompanyCreationService,
  CompanyEditsService,
  CompanyStatusService,
  CompanyEvidenceFilesService,
  CompanyEvidenceUploadsService,
  DepartmentTreeService,
  DepartmentWritesService,
  DepartmentStatusService,
  EmployeeReadsService,
  EmployeeWritesService,
  PriorLeaverWritesService,
  EmployeeLifecycleService,
  BankDocumentsService,
  MyPayrollRequestsService,
  PayrollRequestSubmissionsService,
  PayrollRequestDecisionsService,
  PayrollRequestReadsService,
];
const VERBS = ['get', 'post', 'put', 'patch', 'delete'] as const;

/** The routes that return a `PaginatedResult`. */
const LIST_ROUTES = [
  'GET /users',
  'GET /notices',
  'GET /partners',
  'GET /partner-merge-suggestions',
  'GET /partner-groups',
  'GET /companies',
  'GET /companies/{id}/history',
  'GET /departments/{id}/history',
  'GET /partner-imports',
  'GET /partner-imports/{id}/rows',
  'GET /partner-imports/{id}/assigned-codes',
  'GET /partner-import-rows/pending',
  'GET /employees/{id}/history',
];
/** Short lists that are answered whole, without paging. */
const PLAIN_LIST_ROUTES = [
  'GET /auth/companies',
  'GET /banks',
  'GET /partners/{id}/bank-accounts',
  'GET /partners/{id}/balances',
  'GET /partners/{id}/company-settings',
  'GET /partner-imports/{id}/error-rows',
  'GET /internal-companies',
  'POST /partners/duplicate-suggestions',
  'POST /partners/export',
  'GET /partner-code-changes/waiting-for-me',
  'GET /employees/{id}/payroll-requests',
  'GET /payroll-requests/pending-for-me',
  'GET /me/payroll-requests',
];
/** The routes that answer a file itself (an evidence file, a bank document): no envelope, no JSON. */
const FILE_ROUTES = [
  'GET /companies/{id}/evidences/{evidenceId}/file',
  'GET /payroll-requests/{id}/document',
];
/** The routes whose `data` is `null` when there is nothing to answer with. */
const NULLABLE_ROUTES = ['GET /partners/{id}/code-changes/pending', 'GET /notices/pause-warning'];

type TSchema = SchemaObject | ReferenceObject;

interface IRoute {
  /** As a failure names it: `PATCH /users/{id}`. */
  name: string;
  operation: OperationObject;
  /** The status Nest sends when the handler returns: `@HttpCode`, or 201 for a POST, or 200. */
  answersWith: number;
}

const isReference = (schema: TSchema | undefined): schema is ReferenceObject =>
  schema !== undefined && '$ref' in schema;

const statusesOf = (route: IRoute): number[] => Object.keys(route.operation.responses).map(Number);

const bodyOf = (route: IRoute, status: number): TSchema | undefined => {
  const response = route.operation.responses[String(status)];
  return response && !('$ref' in response)
    ? response.content?.['application/json']?.schema
    : undefined;
};

const documentsAnArray = (route: IRoute): boolean => {
  const body = bodyOf(route, route.answersWith);
  const data = isReference(body) ? undefined : body?.properties?.data;
  return !isReference(data) && data?.type === 'array';
};

/** One entry per route, so a failure shows the route that breaks the rule and how. */
const byRoute = <T>(routes: IRoute[], pick: (route: IRoute) => T): Record<string, T> =>
  Object.fromEntries(routes.map((route) => [route.name, pick(route)]));

const model = { $ref: expect.stringContaining('#/components/schemas/') as unknown };
const success = { type: 'boolean', enum: [true] };
/** What `ResponseInterceptor` sends for a value... */
const ENVELOPE = {
  type: 'object',
  required: ['success', 'data'],
  properties: { success, data: model },
};
/** ...and for a `PaginatedResult`. */
const PAGE = {
  type: 'object',
  required: ['success', 'data', 'meta'],
  properties: {
    success,
    data: { type: 'array', items: model },
    meta: { $ref: getSchemaPath(PaginationMetaDto) },
  },
};

const PLAIN_LIST = {
  ...ENVELOPE,
  properties: { success, data: { type: 'array', items: model } },
};

const NULLABLE = {
  ...ENVELOPE,
  properties: { success, data: { allOf: [model], nullable: true } },
};

/**
 * The OpenAPI document is what the frontend types its calls against. A route added without
 * `@ApiEnvelope` (or `@ApiNoContentResponse` for a 204) documents no body at all and fails here.
 */
describe('OpenAPI document', () => {
  let app: INestApplication;
  let document: OpenAPIObject;
  let routes: IRoute[];

  const answersWith = (operationId: string, verb: string): number => {
    const [controllerName, handlerName = ''] = operationId.split('.');
    const controller = CONTROLLERS.find((candidate) => candidate.name === controllerName);
    const handler: unknown = controller && Reflect.get(controller.prototype, handlerName);
    if (typeof handler !== 'function') {
      throw new Error(`Operation ${operationId} has no handler on a known controller`);
    }
    const declared = Reflect.getMetadata(HTTP_CODE_METADATA, handler) as number | undefined;
    return declared ?? (verb === 'post' ? HttpStatus.CREATED : HttpStatus.OK);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: CONTROLLERS,
      providers: SERVICES.map((service) => ({ provide: service, useValue: {} })),
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
    document = SwaggerModule.createDocument(app, new DocumentBuilder().build(), {
      // Names the handler behind each operation, so the status it answers with can be read.
      operationIdFactory: (controllerKey, methodKey) => `${controllerKey}.${methodKey}`,
    });
    routes = Object.entries(document.paths).flatMap(([path, item]) =>
      VERBS.flatMap((verb) => {
        const operation = item[verb];
        return operation
          ? [
              {
                name: `${verb.toUpperCase()} ${path}`,
                operation,
                answersWith: answersWith(operation.operationId ?? '', verb),
              },
            ]
          : [];
      }),
    );
  });

  afterAll(() => app.close());

  it('covers the routes of every controller', () => {
    expect(routes.map((route) => route.name)).toEqual(
      expect.arrayContaining([
        ...LIST_ROUTES,
        ...NULLABLE_ROUTES,
        'POST /auth/login',
        'GET /users/filters',
        'PATCH /users/{id}',
        'POST /users/{id}/temporary-password',
        'POST /users/{id}/lock',
        'POST /users/{id}/unlock',
        'POST /users/{id}/emergency-lock',
        'GET /companies/actions',
        'GET /companies/form-options',
        'GET /companies/{id}',
        'GET /companies/{id}/form-options',
        'GET /companies/{id}/deactivation-preview',
        'POST /companies',
        'PATCH /companies/{id}',
        'POST /companies/{id}/deactivate',
        'POST /companies/{id}/reactivate',
        'GET /departments',
        'GET /departments/form-options',
        'GET /departments/{id}/form-options',
        'POST /departments',
        'PATCH /departments/{id}',
        'POST /departments/{id}/deactivate',
        'POST /departments/{id}/deactivate/checks',
        'POST /departments/{id}/reactivate',
        'GET /employees',
        'GET /employees/{id}',
        'POST /employees',
        'PATCH /employees/{id}',
        'POST /employees/{id}/resignation',
        'PATCH /employees/{id}/resignation',
        'POST /employees/{id}/rehire',
        'PATCH /employees/{id}/rehire',
        'POST /payroll-requests/{id}/approve',
        'POST /payroll-requests/{id}/approve/checks',
        'POST /me/payroll-documents',
        'POST /me/payroll-requests',
        'POST /me/payroll-requests/checks',
        'POST /me/payroll-requests/{id}/withdraw',
        'GET /me/approver-status',
      ]),
    );
  });

  it('has no route that deletes a user (FIN-01 QT-09)', () => {
    expect(routes.map((route) => route.name)).not.toContain('DELETE /users/{id}');
  });

  it('has no route that deletes a company or one of its evidence files (QT-16, QT-36c g)', () => {
    expect(
      routes.filter(({ name }) => name.startsWith('DELETE /companies')).map(({ name }) => name),
    ).toEqual([]);
  });

  it('documents one success response per route, under the status the route answers with', () => {
    const documented = byRoute(routes, (route) =>
      statusesOf(route).filter((status) => status >= 200 && status < 300),
    );

    expect(documented).toEqual(byRoute(routes, (route) => [route.answersWith]));
  });

  it('documents every body as { success, data }, and a list as a page with meta', () => {
    const withBody = routes.filter(
      (route) =>
        route.answersWith !== (HttpStatus.NO_CONTENT as number) &&
        !FILE_ROUTES.includes(route.name),
    );
    // A list is documented as a whole page. The list routes have to be one.
    const isPage = (route: IRoute): boolean =>
      LIST_ROUTES.includes(route.name) || documentsAnArray(route);
    const shapeOf = (route: IRoute): object => {
      if (PLAIN_LIST_ROUTES.includes(route.name)) {
        return PLAIN_LIST;
      }
      if (NULLABLE_ROUTES.includes(route.name)) {
        return NULLABLE;
      }
      return isPage(route) ? PAGE : ENVELOPE;
    };

    const documented = byRoute(withBody, (route) => bodyOf(route, route.answersWith));

    expect(documented).toEqual(byRoute(withBody, shapeOf));
  });

  it('documents the file routes as a file, not as JSON', () => {
    const files = routes.filter((route) => FILE_ROUTES.includes(route.name));

    expect(files.map((route) => route.name)).toEqual(FILE_ROUTES);
    expect(byRoute(files, (route) => bodyOf(route, route.answersWith))).toEqual(
      byRoute(files, () => undefined),
    );
  });

  it('documents no body for the routes that answer 204', () => {
    const withoutBody = routes.filter(
      (route) => route.answersWith === (HttpStatus.NO_CONTENT as number),
    );

    expect(byRoute(withoutBody, (route) => bodyOf(route, HttpStatus.NO_CONTENT))).toEqual(
      byRoute(withoutBody, () => undefined),
    );
    expect(withoutBody.map((route) => route.name)).toEqual(
      expect.arrayContaining([
        'POST /auth/logout',
        'DELETE /users/{id}/temporary-lock',
        'DELETE /departments/{id}',
      ]),
    );
  });

  it('documents at least one error per route, and every error with the shared error body', () => {
    const errorsOf = (route: IRoute): number[] =>
      statusesOf(route).filter((status) => status >= 400);

    expect(
      routes.filter((route) => errorsOf(route).length === 0).map((route) => route.name),
    ).toEqual([]);
    expect(
      byRoute(routes, (route) => errorsOf(route).map((status) => bodyOf(route, status))),
    ).toEqual(
      byRoute(routes, (route) =>
        errorsOf(route).map(() => ({ $ref: getSchemaPath(ApiErrorResponseDto) })),
      ),
    );
  });

  it('describes every model a response or a request refers to', () => {
    const described = Object.keys(document.components?.schemas ?? {});
    const referred = [
      ...JSON.stringify(document.paths).matchAll(/"\$ref":"#\/components\/schemas\/([^"]+)"/g),
    ].map((match) => match[1]);

    expect(referred).not.toHaveLength(0);
    expect(referred.filter((name) => !described.includes(name ?? ''))).toEqual([]);
  });
});
