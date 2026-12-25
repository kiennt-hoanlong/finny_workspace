import {
  EApiErrorCode,
  EAuditModule,
  EAuditRejectionReason,
  EPermissionAction,
} from '@finny/shared';
import { Controller, ExecutionContext, Get, Post } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ALLOW_RESIGNED_KEY,
  AllowResigned,
} from '../../../common/decorators/allow-resigned.decorator';
import {
  PermissionReadByService,
  RequirePermission,
} from '../../../common/decorators/require-permission.decorator';
import { AppException } from '../../../common/exceptions/app.exception';
import { AuditLogService } from '../../audit-log/audit-log.service';
import { WorkingCompanyService } from '../working-company.service';
import { ResignedGuard } from './resigned.guard';

/** A controller with one route left open, and one added later that nobody marked. */
@Controller('sample')
class SampleController {
  @AllowResigned()
  @Get('open')
  open(): string {
    return 'open';
  }

  @Get('added-later')
  addedLater(): string {
    return 'added later';
  }

  @RequirePermission(EAuditModule.Fin03, EPermissionAction.View)
  @Post('cell')
  cell(): string {
    return 'cell';
  }

  @PermissionReadByService(EAuditModule.Fin01, EPermissionAction.View)
  @Get('cell-of-service')
  cellOfService(): string {
    return 'cell of service';
  }
}

@RequirePermission(EAuditModule.Fin01, EPermissionAction.View)
@Controller('cells')
class CellsController {
  @Get()
  list(): string {
    return 'list';
  }
}

const RESIGNED = { id: 'user-1', hasResigned: true, activeCompanyId: null };

type TTarget = [controller: object, handler: unknown];

const { prototype: sample } = SampleController;
const OPEN: TTarget = [SampleController, Reflect.get(sample, 'open')];
const ADDED_LATER: TTarget = [SampleController, Reflect.get(sample, 'addedLater')];
const CELL: TTarget = [SampleController, Reflect.get(sample, 'cell')];
const CELL_OF_SERVICE: TTarget = [SampleController, Reflect.get(sample, 'cellOfService')];
const CELL_OF_CLASS: TTarget = [CellsController, Reflect.get(CellsController.prototype, 'list')];

describe('ResignedGuard', () => {
  const auditLog = { recordRejection: jest.fn() };
  const workingCompany = { findCurrentRoleCompanyIds: jest.fn() };
  const guard = new ResignedGuard(
    new Reflector(),
    workingCompany as unknown as WorkingCompanyService,
    auditLog as unknown as AuditLogService,
  );

  const check = async ([controller, handler]: TTarget, user?: object): Promise<unknown> => {
    const request = {
      user,
      headers: {},
      ip: '203.0.113.10',
      originalUrl: '/api/v1/sample/cell?q=an',
    };
    const context = {
      getHandler: () => handler,
      getClass: () => controller,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    try {
      return await guard.canActivate(context);
    } catch (error) {
      return error instanceof AppException ? [error.getStatus(), error.code] : error;
    }
  };
  const REFUSED = [403, EApiErrorCode.ResignedProfileOnly];

  beforeEach(() => {
    jest.resetAllMocks();
    workingCompany.findCurrentRoleCompanyIds.mockResolvedValue(['company-1']);
  });

  it('lets through a public route and someone who still works, without reading anything', async () => {
    await expect(check(CELL)).resolves.toBe(true);
    await expect(check(CELL, { ...RESIGNED, hasResigned: false })).resolves.toBe(true);

    expect(workingCompany.findCurrentRoleCompanyIds).not.toHaveBeenCalled();
    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });

  it('lets someone who resigned through on a route marked for it, and on no other', async () => {
    await expect(check(OPEN, RESIGNED)).resolves.toBe(true);
    await expect(check(ADDED_LATER, RESIGNED)).resolves.toEqual(REFUSED);

    expect(auditLog.recordRejection).not.toHaveBeenCalled();
  });

  it('does not open a whole controller: a mark on the class counts for nothing', async () => {
    Reflect.defineMetadata(ALLOW_RESIGNED_KEY, true, SampleController);

    const answer = await check(ADDED_LATER, RESIGNED);

    Reflect.deleteMetadata(ALLOW_RESIGNED_KEY, SampleController);
    expect(answer).toEqual(REFUSED);
  });

  it.each([
    ['its handler', CELL, EAuditModule.Fin03],
    ['its controller', CELL_OF_CLASS, EAuditModule.Fin01],
    ['its service', CELL_OF_SERVICE, EAuditModule.Fin01],
  ])(
    'logs the refusal of a route that needs a cell, asked for on %s',
    async (_where, target, module) => {
      await expect(check(target, RESIGNED)).resolves.toEqual(REFUSED);

      expect(auditLog.recordRejection).toHaveBeenCalledTimes(1);
      expect(auditLog.recordRejection).toHaveBeenCalledWith(
        expect.objectContaining({ actorId: RESIGNED.id, companyId: null }),
        {
          path: '/api/v1/sample/cell',
          attempted: `${module}.view`,
          reason: EAuditRejectionReason.MissingPermission,
          module,
          relatedCompanyIds: ['company-1'],
        },
      );
    },
  );
});
