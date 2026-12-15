import {useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode} from 'react';
import styles from './Knob.module.css';

// The knob turns through 270 degrees, from lower left to lower right.
const SWEEP = 270;
// How far a drag goes for the whole range, and how far before it counts as one.
const TRAVEL = 180;
const SLOP = 4;
const DOUBLE_TAP_MS = 350;

interface KnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  // What a screen reader says for the value ("120 bpm").
  valueText: string;
  // A value marked in orange on the dial; a double tap goes back to it.
  home?: number;
  // For a few choices rather than a range: a tap turns to the next one.
  selector?: boolean;
  // The cap: dark or light, like the two on the EP/BC-1.
  tone?: 'dark' | 'light';
  // Under the knob.
  children?: ReactNode;
}

// A knob in a dish: drag up or right to turn it up, down or left to turn it
// down, or use the arrow keys.
export function Knob({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  valueText,
  home,
  selector = false,
  tone = 'dark',
  children,
}: KnobProps) {
  const drag = useRef<{x: number; y: number; from: number; moved: boolean} | null>(null);
  const lastTap = useRef(0);
  const [turning, setTurning] = useState(false);
  const angleOf = (target: number) => (Math.min(1, Math.max(0, (target - min) / (max - min))) - 0.5) * SWEEP;
  const commit = (next: number) => {
    const stepped = Math.min(max, Math.max(min, min + Math.round((next - min) / step) * step));
    if (stepped !== value) onChange(stepped);
  };

  function handleDown(event: PointerEvent<HTMLDivElement>): void {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {x: event.clientX, y: event.clientY, from: value, moved: false};
    setTurning(true);
  }
  function handleMove(event: PointerEvent<HTMLDivElement>): void {
    const start = drag.current;
    if (!start) return;
    const distance = event.clientX - start.x - (event.clientY - start.y);
    if (!start.moved && Math.abs(distance) < SLOP) return;
    start.moved = true;
    commit(start.from + (distance / TRAVEL) * (max - min));
  }
  function handleUp(event: PointerEvent<HTMLDivElement>): void {
    const tapped = drag.current !== null && !drag.current.moved && event.type === 'pointerup';
    drag.current = null;
    setTurning(false);
    if (!tapped) return;
    if (selector) onChange(value >= max ? min : value + step);
    else if (home !== undefined && event.timeStamp - lastTap.current < DOUBLE_TAP_MS) commit(home);
    lastTap.current = event.timeStamp;
  }
  function handleKey(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') commit(value + step);
    else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') commit(value - step);
    else if (event.key === 'Home') commit(min);
    else if (event.key === 'End') commit(max);
    else return;
    event.preventDefault();
    // Or the page's own arrow keys would change the chord too.
    event.nativeEvent.stopImmediatePropagation();
  }

  // A selector has a mark per choice, a range eleven.
  const marks = selector ? Math.round((max - min) / step) + 1 : 11;
  return (
    <div className={styles.knob}>
      {label && <span className={styles.label}>{label}</span>}
      <div
        className={`${styles.dial} ${styles[tone]}${turning ? ` ${styles.turning}` : ''}`}
        role="slider"
        tabIndex={0}
        aria-label={label || 'Tempo'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={valueText}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={handleUp}
        onKeyDown={handleKey}
      >
        {Array.from({length: marks}, (_, index) => (
          <span
            key={index}
            className={styles.mark}
            style={{'--turn': `${(index / (marks - 1) - 0.5) * SWEEP}deg`} as CSSProperties}
          />
        ))}
        {home !== undefined && (
          <span
            className={`${styles.mark} ${styles.home}`}
            style={{'--turn': `${angleOf(home)}deg`} as CSSProperties}
          />
        )}
        <span className={styles.dish} />
        <span className={styles.cap} />
        <span className={styles.pointer} style={{'--turn': `${angleOf(value)}deg`} as CSSProperties} />
      </div>
      {children}
    </div>
  );
}
