import styles from './Disc.module.css';

// The song's compact disc: it turns while the song plays.
export function Disc({spinning}: {spinning: boolean}) {
  return (
    <span className={`${styles.disc}${spinning ? ` ${styles.spinning}` : ''}`} aria-hidden="true">
      <span className={styles.gloss} />
      <span className={styles.hub} />
    </span>
  );
}
