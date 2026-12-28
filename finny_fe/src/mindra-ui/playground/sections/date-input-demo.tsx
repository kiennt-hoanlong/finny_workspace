import { DateInput, Field, FieldGroup, FieldLabel } from '../../components';
import { DemoLog, useDemoLog } from './demo-log';
import styles from './sections.module.css';

/**
 * Figma "Date Input" with the calendar: empty, holding a date, and disabled. What is
 * reported is logged: `null` for an empty box, the ISO day, or the text typed when it is no day.
 */
export const DateInputDemo = () => {
  const [entry, log] = useDemoLog();
  const logValue = (field: string) => (value: string | null) => log(`${field}: ${value ?? 'null'}`);
  return (
    <div aria-label="Date Input demo" className={styles.demoGrid} role="group">
      <FieldGroup className={styles.voucher}>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-voucher-date">Ngày chứng từ</FieldLabel>
          <DateInput
            id="demo-voucher-date"
            onValueChange={logValue('Ngày chứng từ')}
            pickerLabel="Chọn ngày chứng từ"
            placeholder="dd/mm/yyyy"
          />
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-voucher-date-filled">Ngày chứng từ (có sẵn)</FieldLabel>
          <DateInput
            defaultValue="2026-12-04"
            id="demo-voucher-date-filled"
            onValueChange={logValue('Ngày chứng từ (có sẵn)')}
            pickerLabel="Chọn ngày chứng từ (có sẵn)"
            placeholder="dd/mm/yyyy"
          />
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="demo-voucher-date-disabled">Ngày khoá sổ</FieldLabel>
          <DateInput
            disabled
            defaultValue="2026-11-30"
            id="demo-voucher-date-disabled"
            onValueChange={logValue('Ngày khoá sổ')}
            pickerLabel="Chọn ngày (khoá)"
          />
        </Field>
      </FieldGroup>
      <DemoLog entry={entry} />
    </div>
  );
};
