import type {CSSProperties} from 'react';
import {useState} from 'react';
import {arpeggio, strum} from './audio';
import {Exercises} from './components/Exercises';
import {Scales} from './components/Scales';
import {Fleet} from './components/Fleet';
import {Tuner} from './components/Tuner';
import {SongsView} from './components/SongsView';
import {MODES} from './modes';
import {useAudioUnlock} from './hooks/useAudioUnlock';
import {useKeyboardShortcuts} from './hooks/useKeyboardShortcuts';
import {useModeRoute} from './hooks/useModeRoute';
import {useSongs} from './hooks/useSongs';
import styles from './App.module.css';

export default function App() {
  const songs = useSongs();
  // Which Practice exercise is currently playing (its storageKey), so the space
  // bar can stop it. Owned here because the keyboard handler lives in App.
  const [activeExercise, setActiveExercise] = useState<string | null>(null);
  const [mode, switchMode] = useModeRoute(next => {
    if (next !== 'songs') songs.playback.stop();
    if (next !== 'exercises') setActiveExercise(null);
  });
  useAudioUnlock();

  useKeyboardShortcuts({
    onArrow: songs.step,
    onPlayPause: () => {
      if (mode === 'songs') songs.playback.togglePlay();
      else if (mode === 'exercises' && activeExercise) setActiveExercise(null);
      else strum(songs.chord);
    },
    onStrum: () => strum(songs.chord),
    onArpeggio: () => arpeggio(songs.chord),
  });

  const current = MODES.find(item => item.key === mode)!;
  return (
    <main>
      {/* Wide screens: the name and the sections as flat bold words, the current
          one black on white, over a 3px white rule. Phones: the dock instead, and
          each section but Songs opens on its name as a big title. */}
      <header className={styles.topbar}>
        <h1>
          {/* The name takes you back to the top, like tapping an iOS title bar. */}
          <button className={styles.logo} onClick={() => window.scrollTo(0, 0)}>
            Chords
          </button>
        </h1>
        <nav className={styles.sections} aria-label="Sections">
          {MODES.map(item => (
            <button
              key={item.key}
              className={item.key === mode ? styles.sectionActive : undefined}
              aria-current={item.key === mode ? 'page' : undefined}
              onClick={() => switchMode(item.key)}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>
      {mode !== 'songs' && <h1 className={styles.pageTitle}>{current.label}</h1>}
      {mode === 'exercises' ? (
        <Exercises activeTab={activeExercise} onActivate={setActiveExercise} />
      ) : mode === 'scales' ? (
        <Scales />
      ) : mode === 'tuner' ? (
        <Tuner />
      ) : mode === 'gear' ? (
        <Fleet />
      ) : (
        <SongsView songs={songs} />
      )}
      {/* Phone portrait: the sections move to a floating liquid glass dock, the
          one glass left in the app. Hidden (CSS) wherever the top bar shows them. */}
      <nav
        className={styles.tabBar}
        aria-label="Sections"
        style={
          {
            '--count': MODES.length,
            '--index': MODES.findIndex(item => item.key === mode),
          } as CSSProperties
        }
      >
        {/* The glass lens under the current tab: it slides from one tab to the next. */}
        <span className={styles.tabGlow} aria-hidden="true" />
        {MODES.map(item => (
          <button
            key={item.key}
            className={`${styles.tab}${item.key === mode ? ` ${styles.tabActive}` : ''}`}
            aria-current={item.key === mode ? 'page' : undefined}
            onClick={() => switchMode(item.key)}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </main>
  );
}
