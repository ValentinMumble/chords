import {useState} from 'react';
import type {SongPlayback} from '../hooks/useSongPlayback';
import {isSoundLoaded, preloadSound, whenSoundReady} from '../audio';
import {Knob} from './Knob';
import {padded, Readout} from './Readout';
import styles from './Transport.module.css';

interface TransportProps {
  playback: SongPlayback;
  bpm: number;
  recommendedBpm: number;
  onBpmChange: (bpm: number) => void;
  // To the bar before or after while playing, else to the chord before or after.
  onStep: (step: number) => void;
}

const BPM_MIN = 40;
const BPM_MAX = 160;
const BPM_STEP = 2;

// Skip keys, tempo and play in one strip, play at the far right as on the
// EP/BC-1: under the song on wide screens, pinned above the dock on phones.
export function Transport({playback, bpm, recommendedBpm, onBpmChange, onStep}: TransportProps) {
  const {playing, togglePlay} = playback;
  const [tuning, setTuning] = useState(false);

  async function handlePlay(): Promise<void> {
    const starting = !playing;
    togglePlay();
    if (starting && !isSoundLoaded()) {
      setTuning(true);
      await whenSoundReady();
      setTuning(false);
    }
  }

  return (
    <div className={styles.transport}>
      <button className={`key key-dark ${styles.skip}`} aria-label="Back one" onClick={() => onStep(-1)}>
        <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
          <path d="M2 1v10M14 1v10L5 6z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      <button className={`key key-dark ${styles.skip}`} aria-label="Forward one" onClick={() => onStep(1)}>
        <svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true">
          <path d="M14 1v10M2 1v10l9-5z" fill="currentColor" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      </button>
      <div className={styles.tempo}>
        <Readout items={[{label: tuning ? 'Loading' : 'Tempo', text: padded(bpm), name: `${bpm} bpm`}]} />
        {/* The orange mark is the song's own tempo: a double tap goes back to it. */}
        <Knob
          label=""
          value={bpm}
          min={BPM_MIN}
          max={BPM_MAX}
          step={BPM_STEP}
          home={recommendedBpm}
          valueText={`${bpm} bpm`}
          onChange={onBpmChange}
        />
      </div>
      <button
        className={`key key-blue led ${styles.play}${playing ? ' is-on' : ''}`}
        onPointerEnter={preloadSound}
        onClick={handlePlay}
      >
        {playing ? 'Stop' : 'Play'}
      </button>
    </div>
  );
}
