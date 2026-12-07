import { BanknoteIcon, TrashIcon } from '../../icons';
import { ICON_LIST } from '../../icons/icon-list';
import { Section } from './section';
import styles from './sections.module.css';

export const IconSection = () => (
  <Section title="Icons">
    <ul className={styles.iconGrid}>
      {ICON_LIST.map(({ name, Component }) => (
        <li key={name} className={styles.iconItem}>
          <Component />
          <code className="mindra-text-xs-regular">{name}</code>
        </li>
      ))}
    </ul>
    <div className={styles.iconSamples}>
      <span className={styles.destructiveText}>
        <TrashIcon /> Icon follows the text color (destructive)
      </span>
      <span>
        <BanknoteIcon size={24} /> size={'{24}'}
      </span>
    </div>
  </Section>
);
