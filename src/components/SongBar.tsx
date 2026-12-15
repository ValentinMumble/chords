import {DIFFICULTY_LABELS, type Song} from '../songs';
import {Disc} from './Disc';
import styles from './SongBar.module.css';

interface SongBarProps {
  songs: readonly Song[];
  songIndex: number;
  onSongChange: (index: number) => void;
  playing: boolean;
}

// The song, beside its disc: the artist small above, the title in thin type with
// a chevron. The native menu lies invisibly over it, so a tap
// opens the phone's own song list.
export function SongBar({songs, songIndex, onSongChange, playing}: SongBarProps) {
  const song = songs[songIndex];
  const [title, artist] = song.name.split(' — ');
  return (
    <div className={`as-written ${styles.songBar}`}>
      <Disc spinning={playing} />
      <div className={styles.text}>
        <p className={styles.meta}>{artist}</p>
        <p className={styles.title}>
          {title}
          <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
            <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </p>
      </div>
      <select
        className={styles.select}
        aria-label="Choose a song"
        value={songIndex}
        onChange={event => onSongChange(Number(event.target.value))}
      >
        {([1, 2, 3] as const)
          .filter(tier => songs.some(entry => entry.difficulty === tier))
          .map(tier => (
            <optgroup key={tier} label={DIFFICULTY_LABELS[tier]}>
              {songs.map((entry, index) =>
                entry.difficulty === tier ? (
                  <option key={entry.name} value={index}>
                    {entry.name}
                  </option>
                ) : null,
              )}
            </optgroup>
          ))}
      </select>
    </div>
  );
}
