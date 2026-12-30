import { useEffect, useRef } from 'react';

import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

import { formatVnDateTime } from '@/lib';
import { cn } from '@mindra-ui';

import styles from './book-print-sheet.module.css';

import type { IBookPrintHead } from '@finny/shared';
import type { ReactNode } from 'react';

/** Who signs a book (UC 4.7 bước 7), from left to right. */
const BOOK_SIGNERS = ['bookkeeper', 'chiefAccountant', 'legalRepresentative'] as const;

export type TPrintSigner = (typeof BOOK_SIGNERS)[number] | 'preparer';

/** Prints once what has just come on the page, and tells when the browser is done with it. */
const usePrintOnce = (onDone: () => void): void => {
  const isPrinted = useRef(false);

  useEffect(() => {
    window.addEventListener('afterprint', onDone);
    // Once: React runs an effect twice while the app is developed.
    if (!isPrinted.current) {
      isPrinted.current = true;
      window.print();
    }
    return () => window.removeEventListener('afterprint', onDone);
  }, [onDone]);
};

interface IBookPrintSheetProps {
  head: IBookPrintHead;
  /** Under the company: the form the book follows, or its name. */
  mark: string;
  /** Above the title: what keeps the paper from standing for more than it is. */
  stamp?: string;
  title: string;
  /** Under the title: what the rows are. */
  scope: string;
  /** Above the table, a line each: what the reader must know of the figures. */
  notices?: readonly string[];
  orientation: 'portrait' | 'landscape';
  /** Who signs, from left to right: the three of a book when left out. */
  signers?: readonly TPrintSigner[];
  /** The table. */
  children: ReactNode;
  onDone: () => void;
}

/**
 * One print on A4 (Figma 3424:604379, 3424:604601, 3424:604307): the company, who printed it and
 * when, the title, the table and the places to sign. It opens the print dialog of the browser as
 * soon as it is there, outside the page, which is not printed; on screen it does not show. The
 * light colours are its own: paper is white whatever the theme of the screen.
 */
export const BookPrintSheet = ({
  head,
  mark,
  stamp,
  title,
  scope,
  notices = [],
  orientation,
  signers = BOOK_SIGNERS,
  children,
  onDone,
}: IBookPrintSheetProps) => {
  const { t } = useTranslation('journalBook');
  usePrintOnce(onDone);

  return createPortal(
    <section
      className={cn(styles.sheet, styles[orientation], 'mindra-text-xs-regular')}
      data-theme="light"
    >
      <div className={styles.head}>
        <div>
          <p>{t('header.company', { company: head.companyName })}</p>
          <p>{mark}</p>
        </div>
        <div className={styles.issuer}>
          <p>{t('print.printedBy', { name: head.printedBy })}</p>
          <p>{t('print.printedAt', { at: formatVnDateTime(new Date(head.printedAt)) })}</p>
        </div>
      </div>
      {stamp ? <p className={cn(styles.stamp, 'mindra-text-sm-semibold')}>{stamp}</p> : null}
      <h1 className={cn(styles.title, 'mindra-text-lg-semibold')}>{title}</h1>
      <p className={styles.scope}>{scope}</p>
      {notices.map((notice) => (
        <p key={notice} className={cn(styles.notice, 'mindra-text-xs-semibold')}>
          {notice}
        </p>
      ))}
      {children}
      <div className={styles.signatures}>
        {signers.map((signer) => (
          <div key={signer} className={styles.signer}>
            <p className="mindra-text-xs-semibold">{t(`print.signer.${signer}`)}</p>
            <p className={styles.signHint}>{t('print.sign')}</p>
          </div>
        ))}
      </div>
    </section>,
    document.body,
  );
};
