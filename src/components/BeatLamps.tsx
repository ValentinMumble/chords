import type {CSSProperties} from 'react';
import styles from './BeatLamps.module.css';

interface BeatLampsProps {
  // Beats in a full bar: one lamp each.
  beats: number;
  beatSeconds: number;
  playing: boolean;
  // The chord being played and the beat of the bar it starts on: the lamps take
  // their time from it, so they never drift from the sound.
  barIndex: number;
  startBeat: number;
}

// One lamp per beat of the bar, lit in turn while the song plays.
export function BeatLamps({beats, beatSeconds, playing, barIndex, startBeat}: BeatLampsProps) {
  return (
    <span className={styles.lamps} key={`${playing}:${barIndex}:${beats}`} aria-hidden="true">
      {Array.from({length: beats}, (_, beat) => (
        <span
          key={beat}
          className={playing ? styles.running : undefined}
          style={
            {
              '--bar': `${beats * beatSeconds}s`,
              '--delay': `${((beat - startBeat + beats) % beats) * beatSeconds}s`,
            } as CSSProperties
          }
        >
          {beat + 1}
        </span>
      ))}
    </span>
  );
}
