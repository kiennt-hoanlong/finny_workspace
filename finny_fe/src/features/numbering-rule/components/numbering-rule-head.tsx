import { useState } from 'react';

import { useTranslation } from 'react-i18next';

import { ReadFailure } from '@/features/approval';
import { Field, FieldLabel, Input } from '@mindra-ui';

import { useVoucherTypeNumberingQuery } from '../hooks';
import { composeNumberingWays } from '../numbering-view';
import { useNumberingErrorText } from '../use-numbering-error-text';
import { LatestNumberField } from './latest-number-field';
import styles from './numbering-rule.module.css';
import { NumberingWayOptions } from './numbering-way-options';

import type { INumberingRow } from '@finny/shared';

import type { TNumberingRuleForm } from '../use-numbering-rule-form';

interface INumberingRuleHeadProps {
  row: INumberingRow;
  ruleForm: TNumberingRuleForm;
  companyName: string;
}

/**
 * The top of the dialog: "Công ty" and "Loại chứng từ" read only (Bảng 4.17a rows 1, 2; Thiết lập
 * only, Figma 681:60726), then for a voucher type the ways of Bảng 4.17b and "Số chứng từ gần
 * nhất". The journal entry numbers have neither (Thiết lập số bút toán bước 2).
 */
export const NumberingRuleHead = ({ row, ruleForm, companyName }: INumberingRuleHeadProps) => {
  const { t } = useTranslation('numberingRule');
  const { voucherType } = row;
  const type = useVoucherTypeNumberingQuery(voucherType?.id ?? null);
  const errorText = useNumberingErrorText();
  const [isFromLatest, setIsFromLatest] = useState(false);
  const ways = type.data ? composeNumberingWays(type.data) : [];

  return (
    <>
      {ruleForm.isChange ? null : (
        <div className={styles.formFields}>
          <Field>
            <FieldLabel className={styles.required} htmlFor="numbering-company">
              {t('field.company')}
            </FieldLabel>
            <Input
              readOnly
              className={styles.readOnly}
              id="numbering-company"
              value={companyName}
            />
          </Field>
          {voucherType ? (
            <Field>
              <FieldLabel className={styles.required} htmlFor="numbering-type">
                {t('field.type')}
              </FieldLabel>
              <Input
                readOnly
                className={styles.readOnly}
                id="numbering-type"
                value={voucherType.name}
              />
            </Field>
          ) : null}
        </div>
      )}
      {type.isError ? (
        <ReadFailure
          describeError={(error) => errorText(error).text}
          error={type.error}
          onRetry={() => {
            void type.refetch();
          }}
        />
      ) : null}
      {voucherType && ways.length > 0 ? (
        <NumberingWayOptions
          draft={ruleForm.draft}
          isFromLatest={isFromLatest}
          today={ruleForm.today}
          ways={ways}
          years={ruleForm.years}
          onChoose={(way) => {
            setIsFromLatest(false);
            ruleForm.chooseWay(way);
          }}
        />
      ) : null}
      {voucherType ? (
        <LatestNumberField onReadChange={setIsFromLatest} ruleForm={ruleForm} />
      ) : null}
    </>
  );
};
