import {CHORDS_BY_NAME, frenchName, type ChordName} from '../chords';
import {Fretboard} from './Fretboard';
import styles from './NextUpCard.module.css';

export function NextUpCard({chordName}: {chordName: ChordName}) {
  return (
    <div className={styles.nextBox} aria-live="polite">
      <div className={styles.text}>
        <p className={styles.label}>Next</p>
        <p className={styles.name}>{chordName}</p>
        <p className={styles.fr}>{frenchName(chordName)}</p>
      </div>
      <Fretboard chord={CHORDS_BY_NAME[chordName]} variant="mini" />
    </div>
  );
}
