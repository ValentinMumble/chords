import styles from './Switch.module.css';

// A slide switch, like the orange jog: the slot glows once it is on.
export function Switch({label, on, onToggle}: {label: string; on: boolean; onToggle: () => void}) {
  return (
    <button className={styles.switch} aria-pressed={on} onClick={onToggle}>
      <span className={styles.slot} aria-hidden="true" />
      {label}
    </button>
  );
}
