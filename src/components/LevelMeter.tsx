import {useEffect, useRef} from 'react';
import {outputLevels} from '../audio';
import styles from './LevelMeter.module.css';

const LIGHTS = 9;
const FLOOR_DB = -42;
const TOP_DB = -3;
const REFRESH_MS = 50;

// The left and right level meter: what is really playing, read 20 times a second.
// The lights are set by hand, so the rest of the page does not render again.
export function LevelMeter() {
  const meter = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shown = [0, 0];
    const timer = window.setInterval(() => {
      outputLevels().forEach((peak, side) => {
        const decibels = peak > 0 ? 20 * Math.log10(peak) : FLOOR_DB;
        const level = Math.min(LIGHTS, Math.max(0, ((decibels - FLOOR_DB) / (TOP_DB - FLOOR_DB)) * LIGHTS));
        // Up at once, down one light at a time.
        const next = Math.max(Math.round(level), shown[side] - 1);
        if (next === shown[side]) return;
        shown[side] = next;
        meter.current?.children[side]?.setAttribute('style', `--lit: ${next}`);
      });
    }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <div className={styles.level} aria-hidden="true">
      <div className={styles.sides}>
        <span>L</span>
        <span>R</span>
      </div>
      <div className={styles.meter} ref={meter}>
        <span />
        <span />
      </div>
    </div>
  );
}
