import { useMemo } from 'react';

import { useTranslation } from 'react-i18next';

import { cn, Lookup, normalizeSearchText } from '@mindra-ui';

import styles from './bank-lookup.module.css';

import type { IBank } from '@finny/shared';
import type { ComponentProps, KeyboardEvent } from 'react';

type TBankLookupProps = Omit<
  ComponentProps<typeof Lookup>,
  | 'options'
  | 'codeLabel'
  | 'nameLabel'
  | 'detailLabel'
  | 'emptyText'
  | 'filterOption'
  | 'rankOption'
> & {
  banks: IBank[];
  /** The catalogue could not be read: the list says so instead of "no bank matches". */
  isError?: boolean;
};

/** Words a full name starts with that tell nothing of which bank it is: "Ngân hàng TMCP …". */
const LEGAL_WORDS = [
  'ngan hang',
  'thuong mai',
  'tmcp',
  'co phan',
  'tnhh',
  'trach nhiem huu han',
  'mtv',
  'mot thanh vien',
  'lien doanh',
];

/** "ngan hang tmcp ngoai thuong viet nam" without its legal words: "ngoai thuong viet nam". */
const getDistinctiveName = (fullName: string): string => {
  const word = LEGAL_WORDS.find((legal) => fullName.startsWith(`${legal} `));
  return word ? getDistinctiveName(fullName.slice(word.length + 1)) : fullName;
};

interface IBankSearchTexts {
  /** What people call the bank: its code and its short name. */
  callNames: string[];
  /** Its full name without the legal words. */
  distinctiveName: string;
  /** Everything a bank is found by. */
  all: string[];
}

/**
 * What a bank is found by (QT-31 d): its short name, its full name and its SWIFT code, and also
 * the code people call it by, since the rule's own example finds Vietcombank by "VCB".
 */
const getSearchTexts = (bank: IBank): IBankSearchTexts => {
  const callNames = [bank.code, bank.shortName].map(normalizeSearchText);
  const fullName = normalizeSearchText(bank.name);
  return {
    callNames,
    distinctiveName: getDistinctiveName(fullName),
    all: [...callNames, fullName, normalizeSearchText(bank.swiftCode ?? '')],
  };
};

/**
 * Lower first, since Enter takes the first row and the bank meant must lead:
 * - 0: called exactly what is typed ("VCB" is Vietcombank);
 * - 1: called something that starts with it;
 * - 2 to 3: the full name starts with it once the legal words are gone, the more of the name it
 *   covers the better. "ngoai thuong" puts Vietcombank ("ngoai thuong viet nam") before CBBank
 *   ("ngoai thuong cong nghe so (vietcombank neo limited)");
 * - 3: has it anywhere else, as VietCapitalBank's SWIFT code VCBCVNVX has "VCB".
 */
const getMatchRank = (texts: IBankSearchTexts, needle: string): number => {
  if (texts.callNames.includes(needle)) return 0;
  if (texts.callNames.some((name) => name.startsWith(needle))) return 1;
  if (texts.distinctiveName.startsWith(needle)) {
    return 3 - needle.length / texts.distinctiveName.length;
  }
  return 3;
};

/**
 * The bank of an account, from the bank catalogue (QT-31 d): typing part of a short name, a full
 * name or a SWIFT code, in any case and with or without accents, keeps the banks that have it.
 * Each row shows the three, the full name wrapping rather than cut; the field shows the short
 * name, as the table of accounts does.
 */
export const BankLookup = ({
  banks,
  isError = false,
  className,
  onKeyDown,
  ...props
}: TBankLookupProps) => {
  const { t } = useTranslation('partner');
  const options = useMemo(
    () =>
      banks.map((bank) => ({
        value: bank.id,
        code: bank.shortName,
        detail: bank.swiftCode ?? undefined,
        name: bank.name,
      })),
    [banks],
  );
  const searchTexts = useMemo(
    () => new Map(banks.map((bank) => [bank.id, getSearchTexts(bank)])),
    [banks],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Enter in an open list that has no row to take (the catalogue still loads, or nothing
    // matches) would send the form. The lookup has taken Enter itself when a row was there.
    const isOpen = event.currentTarget.getAttribute('aria-expanded') === 'true';
    if (event.key === 'Enter' && isOpen && !event.defaultPrevented) event.preventDefault();
    onKeyDown?.(event);
  };

  return (
    <Lookup
      className={cn(styles.lookup, className)}
      codeLabel={t('bank.lookup.shortName')}
      detailLabel={t('bank.lookup.swiftCode')}
      emptyText={isError ? t('bank.banksFailed') : t('bank.lookup.empty')}
      nameLabel={t('bank.lookup.name')}
      onKeyDown={handleKeyDown}
      options={options}
      filterOption={(option, query) => {
        const needle = normalizeSearchText(query);
        return searchTexts.get(option.value)?.all.some((text) => text.includes(needle)) ?? false;
      }}
      rankOption={(option, query) => {
        const texts = searchTexts.get(option.value);
        return texts ? getMatchRank(texts, normalizeSearchText(query)) : 3;
      }}
      {...props}
    />
  );
};
