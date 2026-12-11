import {frenchName} from '../chords';
import {SONGS} from '../songs';
import type {SongsState} from '../hooks/useSongs';
import {ChordActions} from './ChordActions';
import {ChordFilters} from './ChordFilters';
import {ChordGrid} from './ChordGrid';
import {Fretboard} from './Fretboard';
import {KeyboardHint} from './KeyboardHint';
import {NextUpCard} from './NextUpCard';
import {Progression} from './Progression';
import {SongBar} from './SongBar';
import {StrumPattern} from './StrumPattern';
import {Transport} from './Transport';
import styles from './SongsView.module.css';

// The Songs section: the song and its transport, the current chord big with its
// diagram, the next chord, the bars and the strum pattern, then the chord
// library. Wide screens lay these out as a grid; phones stack them, with the
// transport pinned above the dock (SongsView.module.css).
export function SongsView({songs}: {songs: SongsState}) {
  const {version, meter, chord, playback} = songs;
  const rhythm = version.pick ?? version.pattern;
  return (
    <>
      <div className={styles.songs}>
        <div className={styles.song}>
          <SongBar songs={SONGS} songIndex={songs.songIndex} onSongChange={songs.changeSong} />
        </div>
        <div className={styles.transport}>
          <Transport
            playback={playback}
            bpm={songs.bpm}
            recommendedBpm={version.bpm}
            onBpmChange={songs.setBpm}
            sound={songs.activeSound.id}
            onSoundChange={songs.setSound}
          />
        </div>
        <div className={styles.head}>
          <p className={styles.chordTitle}>{chord.name}</p>
          <p className={styles.chordSub}>{frenchName(chord.name)}</p>
          <ChordActions chord={chord} />
        </div>
        <div className={styles.next}>
          <NextUpCard chordName={songs.nextChordName} />
        </div>
        <div className={styles.diagram} ref={songs.diagramRef}>
          <Fretboard chord={chord} />
        </div>
        <section className={styles.bars} aria-label="Bars">
          <p className={styles.label}>Bars</p>
          <Progression bars={version.bars} meter={meter} playback={playback} onBarSelect={songs.selectBar} />
        </section>
        <section className={styles.strum}>
          <StrumPattern
            pattern={version.pattern}
            pick={version.pick}
            playing={playback.playing}
            subdivision={meter.subdivision}
            sweepSeconds={(rhythm.length * 60) / (songs.bpm * meter.subdivision)}
          />
        </section>
      </div>
      <h2 className={styles.libraryTitle}>Chord library</h2>
      <ChordFilters
        filter={songs.activeFilter}
        onFilterChange={songs.setFilter}
        shape={songs.activeShape}
        onShapeChange={songs.setShape}
      />
      {songs.visible.length > 0 ? (
        <ChordGrid chords={songs.visible} selected={chord.name} onSelect={songs.selectChord} />
      ) : (
        <p className={styles.emptyGrid}>No chords match these filters.</p>
      )}
      <KeyboardHint />
    </>
  );
}
