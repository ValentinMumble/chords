import {frenchName} from '../chords';
import {SONGS} from '../songs';
import type {SongsState} from '../hooks/useSongs';
import {BeatLamps} from './BeatLamps';
import {ChordActions} from './ChordActions';
import {ChordFilters} from './ChordFilters';
import {ChordGrid} from './ChordGrid';
import {Fretboard} from './Fretboard';
import {KeyboardHint} from './KeyboardHint';
import {NextUpCard} from './NextUpCard';
import {Progression} from './Progression';
import {Panel} from './Panel';
import {SongBar} from './SongBar';
import {StrumPattern} from './StrumPattern';
import {Transport} from './Transport';
import styles from './SongsView.module.css';

// The Songs section: the current chord big with its diagram and the next chord on
// a black screen, the song, its transport, the bars and the strum pattern as
// controls around it, then the chord library. Wide screens put the controls beside
// the screen; phones stack them, with the transport pinned above the dock
// (SongsView.module.css).
export function SongsView({songs}: {songs: SongsState}) {
  const {version, meter, chord, playback} = songs;
  const rhythm = version.pick ?? version.pattern;
  const beatsBefore = version.bars.slice(0, playback.barIndex).reduce((sum, bar) => sum + bar.beats, 0);
  return (
    <>
      <div className={styles.songs}>
        <div className={styles.song}>
          <SongBar
            songs={SONGS}
            songIndex={songs.songIndex}
            onSongChange={songs.changeSong}
            playing={playback.playing}
          />
        </div>
        <div className={styles.transport}>
          <Transport
            playback={playback}
            bpm={songs.bpm}
            recommendedBpm={version.bpm}
            onBpmChange={songs.setBpm}
            onStep={songs.step}
          />
        </div>
        <div className={styles.panel}>
          <Panel songs={songs} />
        </div>
        <div className={`screen as-written ${styles.stage}`}>
          <div className={styles.head}>
            <p className={styles.chordTitle}>{chord.name}</p>
            <p className={styles.chordSub}>{frenchName(chord.name)}</p>
          </div>
          <div className={styles.next}>
            <NextUpCard chordName={songs.nextChordName} />
          </div>
          <div className={styles.diagram} ref={songs.diagramRef}>
            <Fretboard chord={chord} />
          </div>
        </div>
        <div className={styles.actions}>
          <ChordActions chord={chord} />
        </div>
        <section className={styles.bars} aria-label="Bars">
          <p className={styles.label}>
            Bars
            <BeatLamps
              beats={meter.beats}
              beatSeconds={60 / songs.bpm}
              playing={playback.playing}
              barIndex={playback.barIndex}
              startBeat={beatsBefore % meter.beats}
            />
          </p>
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
