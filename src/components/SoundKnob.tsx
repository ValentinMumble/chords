import {GUITAR_SOUNDS} from '../audio';
import {Knob} from './Knob';
import styles from './SoundKnob.module.css';

interface SoundKnobProps {
  sound: string;
  onChange: (sound: string) => void;
}

// The guitar sound: turn the knob, tap it for the next one, or tap the name for
// the whole list.
export function SoundKnob({sound, onChange}: SoundKnobProps) {
  const index = Math.max(
    0,
    GUITAR_SOUNDS.findIndex(entry => entry.id === sound),
  );
  return (
    <Knob
      label="Sound"
      value={index}
      min={0}
      max={GUITAR_SOUNDS.length - 1}
      valueText={GUITAR_SOUNDS[index].label}
      selector
      onChange={next => onChange(GUITAR_SOUNDS[next].id)}
    >
      <span className={styles.name}>
        {GUITAR_SOUNDS[index].label}
        <select aria-label="Guitar sound" value={sound} onChange={event => onChange(event.target.value)}>
          {GUITAR_SOUNDS.map(entry => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </span>
    </Knob>
  );
}
