import { EAuditModule, EPermissionAction } from '@finny/shared';

import { composeCellKey, isCellOn, toggleCell } from './format';

import type { IRoleMatrixCell } from '@finny/shared';

import type { TCellChanges } from './types';

const { View, Create, Update } = EPermissionAction;
const { Fin04, Fin21 } = EAuditModule;

const cell = (module: EAuditModule, action: EPermissionAction, isOn: boolean): IRoleMatrixCell => ({
  module,
  action,
  isOn,
  hardLock: null,
});

const cells = new Map(
  [
    cell(Fin04, View, false),
    cell(Fin04, Create, false),
    cell(Fin04, Update, false),
    cell(Fin21, View, true),
    cell(Fin21, Update, true),
  ].map((each) => [composeCellKey(each.module, each.action), each]),
);

const NONE: TCellChanges = new Map();

describe('toggleCell', () => {
  it('switches View on with another action of the row (QT-30 b, H14)', () => {
    const changes = toggleCell(cells, NONE, Fin04, Update);
    expect(isCellOn(cells, changes, Fin04, Update)).toBe(true);
    expect(isCellOn(cells, changes, Fin04, View)).toBe(true);
    expect(changes.size).toBe(2);
  });

  it('keeps View while another action of the row is on (4a, R14)', () => {
    expect(toggleCell(cells, NONE, Fin21, View)).toBe(NONE);
  });

  it('forgets a change switched back to what was read', () => {
    const once = toggleCell(cells, NONE, Fin04, Create);
    const twice = toggleCell(cells, once, Fin04, Create);
    expect(isCellOn(cells, twice, Fin04, Create)).toBe(false);
    expect([...twice.keys()]).toEqual([composeCellKey(Fin04, View)]);
  });

  it('switches View off once the row has nothing else on', () => {
    const changes = toggleCell(cells, toggleCell(cells, NONE, Fin21, Update), Fin21, View);
    expect(isCellOn(cells, changes, Fin21, View)).toBe(false);
  });
});
