import { focusOnMount } from '@/lib';
import { Callout } from '@mindra-ui';

import styles from './partner-merge-error-callout.module.css';

interface IPartnerMergeErrorCalloutProps {
  /** Translated reason the last command failed. */
  title: string;
}

/**
 * Why a command of the merge pages failed: making, confirming or rejecting a suggestion. It takes
 * the focus as it shows, the button that sent the command being held by then. The frame takes it,
 * not the alert inside: a screen reader would read a focused alert twice, or cut it short.
 * GOV.UK's error summary keeps the two apart for the same reason.
 */
export const PartnerMergeErrorCallout = ({ title }: IPartnerMergeErrorCalloutProps) => (
  <div ref={focusOnMount} className={styles.frame} tabIndex={-1}>
    <Callout title={title} tone="destructive" />
  </div>
);
