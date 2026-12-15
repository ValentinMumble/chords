import {useState} from 'react';
import {arpeggio, arpeggioDuration, strum} from '../audio';
import type {Chord} from '../types';
import styles from './ChordActions.module.css';

export function ChordActions({chord}: {chord: Chord}) {
  const [arpKey, setArpKey] = useState(0);
  const [arpActive, setArpActive] = useState(false);
  const [arpDuration, setArpDuration] = useState(0);

  function playArpeggio(): void {
    setArpDuration(arpeggioDuration(chord));
    setArpKey(key => key + 1);
    setArpActive(true);
    arpeggio(chord);
  }

  return (
    <div className={styles.actions}>
      <button className="key" onClick={() => strum(chord)}>
        Strum
      </button>
      <button className="key" onClick={playArpeggio}>
        {arpActive && (
          <span
            key={arpKey}
            className={styles.arpProgress}
            style={{animationDuration: `${arpDuration}s`}}
            onAnimationEnd={() => setArpActive(false)}
          />
        )}
        Arpeggio
      </button>
    </div>
  );
}
