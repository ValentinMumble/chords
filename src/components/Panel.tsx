import type {SongsState} from '../hooks/useSongs';
import {Knob} from './Knob';
import {LevelMeter} from './LevelMeter';
import {padded, Readout} from './Readout';
import {SoundKnob} from './SoundKnob';
import styles from './Panel.module.css';

// What the song is doing, on the red display (the bar being played, how many
// there are, the capo), then the sound and level knobs and the level meter.
export function Panel({songs}: {songs: SongsState}) {
  const {song, version, playback, level} = songs;
  return (
    <div className={styles.panel}>
      <Readout
        items={[
          {label: 'Bar', text: padded(playback.barIndex + 1)},
          {label: 'Of', text: padded(version.bars.length)},
          {
            label: 'Capo',
            text: song.capo ? padded(song.capo) : '---',
            name: song.capo ? `Capo ${song.capo}` : 'No capo',
          },
        ]}
      />
      <div className={styles.knobs}>
        <SoundKnob sound={songs.activeSound.id} onChange={songs.setSound} />
        <Knob
          label="Level"
          value={level}
          min={0}
          max={100}
          step={2}
          valueText={`${level} percent`}
          tone="light"
          onChange={songs.setLevel}
        >
          <span className={styles.under}>{level}</span>
        </Knob>
        <LevelMeter />
      </div>
    </div>
  );
}
