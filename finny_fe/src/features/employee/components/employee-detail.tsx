import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { useOpenDialog } from '@/lib';
import { Callout, Tabs, TabsContent, TabsList, TabsTrigger } from '@mindra-ui';

import { ConfirmDialog } from './confirm-dialog';
import { EmployeeActions } from './employee-actions';
import { EmployeeDialogs } from './employee-dialogs';
import { EmployeeHistory } from './employee-history';
import { EmployeeInfoCard } from './employee-info-card';
import { EmployeeStatusBadge } from './employee-status-badge';
import styles from './employee.module.css';
import { PayrollAccountCard } from './payroll-account-card';
import { PayrollRequestsCard } from './payroll-requests-card';
import { PendingRequestCallout } from './pending-request-callout';
import { PersonalDataCard } from './personal-data-card';
import { useEmployeeDelete } from './use-employee-delete';
import { useRefusalText } from './use-refusal-text';
import { useRevealedNumbers } from './use-revealed-numbers';

import type { IEmployeeDetail } from '@finny/shared';

import type { TEmployeeDialog } from './employee-actions';

const GENERAL_TAB = 'general';
const HISTORY_TAB = 'history';

interface IEmployeeDetailProps {
  employee: IEmployeeDetail;
  onDeleted: (code: string) => void;
  /** A sentence of Bảng 3.6 handed over by the page that led here (the record just added). */
  initialNotice?: string;
}

/** A sentence of Bảng 3.6 once a step is saved, and the reminder of step 2. */
interface INotice {
  text: string;
  headOf: string[];
}

/**
 * The record page (FIN-01 UC 4.8, Figma 736:295904): its buttons by state, the cards, the requests
 * and the history. A refused delete shows its reasons above the page (Figma 739:102867).
 */
export const EmployeeDetail = ({ employee, onDeleted, initialNotice }: IEmployeeDetailProps) => {
  const { t } = useTranslation('employee');
  const refusal = useRefusalText();
  const { dialog, open, close, finish, isClear } = useOpenDialog<TEmployeeDialog>();
  const [notice, setNotice] = useState<INotice | null>(
    initialNotice ? { text: initialNotice, headOf: [] } : null,
  );
  const [tab, setTab] = useState(GENERAL_TAB);
  const revealed = useRevealedNumbers(employee.id);
  const deletion = useEmployeeDelete(employee.id, () => onDeleted(employee.code), isClear);
  const deleteRefusal = refusal(deletion.error);
  // The question shows a refusal of its own answer; without one, the page does.
  const isRefusedAtOnce = deletion.question === null && deletion.blocked.length === 0;

  return (
    <>
      <header className={styles.recordHeader}>
        <h1 className="mindra-text-xl-semibold">
          {t('format.recordName', { code: employee.code, name: employee.fullName })}
        </h1>
        <EmployeeStatusBadge status={employee.status} />
        <EmployeeActions
          employee={employee}
          isDeleting={deletion.isPending}
          onDelete={deletion.start}
          onOpen={(next) => {
            setNotice(null);
            deletion.forget();
            open(next);
          }}
        />
      </header>
      {deletion.blocked.length > 0 ? (
        <Callout title={t('delete.blockedTitle')} tone="destructive">
          <ul className={styles.blockedList}>
            {deletion.blocked.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Callout>
      ) : null}
      {deleteRefusal && isRefusedAtOnce ? (
        <Callout title={deleteRefusal} tone="destructive" />
      ) : null}
      {notice ? (
        <Callout title={notice.text} tone="success">
          {notice.headOf.length > 0
            ? t('resignation.headReminder', { departments: notice.headOf.join(', ') })
            : null}
        </Callout>
      ) : null}
      <Tabs className={styles.column} defaultValue={GENERAL_TAB} onValueChange={setTab} value={tab}>
        <TabsList variant="line">
          <TabsTrigger value={GENERAL_TAB}>{t('tab.general')}</TabsTrigger>
          <TabsTrigger value={HISTORY_TAB}>{t('tab.history')}</TabsTrigger>
        </TabsList>
        <TabsContent className={styles.column} value={GENERAL_TAB}>
          <PendingRequestCallout employee={employee} />
          <div className={styles.layout}>
            <div className={styles.column}>
              <EmployeeInfoCard employee={employee} />
              <PersonalDataCard employee={employee} revealed={revealed} />
            </div>
            <PayrollAccountCard employee={employee} revealed={revealed} />
            <PayrollRequestsCard employeeId={employee.id} />
          </div>
        </TabsContent>
        <TabsContent value={HISTORY_TAB}>
          {/* The history is read only once its tab is opened. */}
          {tab === HISTORY_TAB ? <EmployeeHistory employeeId={employee.id} /> : null}
        </TabsContent>
      </Tabs>
      <EmployeeDialogs
        dialog={dialog}
        employee={employee}
        onClose={close}
        onDone={(text, headOf = []) => {
          // Saved once its dialog was left, it is told all the same, and closes no other.
          finish();
          revealed.hideAll();
          setNotice({ text, headOf });
        }}
      />
      <ConfirmDialog
        isDestructive
        confirmLabel={t('action.delete')}
        error={deleteRefusal}
        isOpen={deletion.question !== null}
        isPending={deletion.isPending}
        message={deletion.question ?? ''}
        onClose={deletion.closeQuestion}
        onConfirm={deletion.confirm}
        title={t('delete.title')}
      />
    </>
  );
};
