import { EAuditAction, EAuditModule, EAuditObjectType, EManualControlLevel } from '@finny/shared';
import { composeUpdateEntries } from './account-audit';

const account = {
  id: 'a-64171',
  companyId: 'hl',
  name: 'Phí sàn',
  nameEn: null,
  postingLocked: false,
  manualControlLevel: EManualControlLevel.Free,
};

describe('composeUpdateEntries (QT-62, QT-84)', () => {
  it('H08: one line with the fields changed, before and after', () => {
    expect(
      composeUpdateEntries(
        account,
        { name: 'Phí sàn TMĐT', nameEn: null, postingLocked: true },
        EManualControlLevel.Free,
      ),
    ).toEqual([
      {
        action: EAuditAction.Update,
        module: EAuditModule.Fin02,
        objectType: EAuditObjectType.Account,
        objectId: 'a-64171',
        companyId: 'hl',
        before: { name: 'Phí sàn', postingLocked: false },
        after: { name: 'Phí sàn TMĐT', postingLocked: true },
      },
    ]);
  });

  it('H10: a changed control level is a line of its own, Đổi chính sách', () => {
    const entries = composeUpdateEntries(
      account,
      { name: 'Phí sàn' },
      EManualControlLevel.Sensitive,
    );

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      action: EAuditAction.ChangePolicy,
      before: { manualControlLevel: EManualControlLevel.Free },
      after: { manualControlLevel: EManualControlLevel.Sensitive },
    });
  });

  it('nothing changed: no line', () => {
    expect(composeUpdateEntries(account, { name: 'Phí sàn' }, EManualControlLevel.Free)).toEqual(
      [],
    );
  });
});
