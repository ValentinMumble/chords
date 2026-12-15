import type {ReactNode} from 'react';
import styles from './Readout.module.css';

// Which of the seven segments each character lights: top, upper right, lower
// right, bottom, lower left, upper left, middle.
const SEGMENTS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  ' ': '',
};
const SHAPES: Record<string, string> = {
  a: '2.6,1 9.4,1 8.2,3 3.8,3',
  b: '10,1.6 10,9.2 9,9.7 8.2,8.6 8.2,3.6',
  c: '10,10.8 10,18.4 8.2,16.4 8.2,11.4 9,10.3',
  d: '2.6,19 9.4,19 8.2,17 3.8,17',
  e: '2,10.8 2,18.4 3.8,16.4 3.8,11.4 3,10.3',
  f: '2,1.6 2,9.2 3,9.7 3.8,8.6 3.8,3.6',
  g: '3.4,10 4.2,9.1 7.8,9.1 8.6,10 7.8,10.9 4.2,10.9',
};
const WIDTH = 13;

function Digits({text}: {text: string}) {
  // A point sits after its digit and takes no place of its own.
  const cells: {char: string; point: boolean}[] = [];
  for (const char of text) {
    if (char === '.' && cells.length > 0) cells[cells.length - 1].point = true;
    else cells.push({char, point: false});
  }
  return (
    <svg className={styles.digits} viewBox={`0 0 ${cells.length * WIDTH + 3} 20`} aria-hidden="true">
      {cells.map(({char, point}, index) => (
        <g key={index} transform={`translate(${index * WIDTH + 2.5} 0) skewX(-6)`}>
          {Object.entries(SHAPES).map(([segment, points]) => (
            <polygon
              key={segment}
              points={points}
              className={SEGMENTS[char]?.includes(segment) ? styles.lit : styles.unlit}
            />
          ))}
          {point && <circle cx={12.4} cy={18} r={1.1} className={styles.lit} />}
        </g>
      ))}
    </svg>
  );
}

// Numbers on the red seven-segment display, each with its name above a thin
// line. Several in one Readout share a window, like track, index, min and sec on
// the EP/BC-1.
export function Readout({
  items,
  children,
}: {
  items: {label: string; text: string; name?: string}[];
  children?: ReactNode;
}) {
  return (
    <div className={styles.readout}>
      <div className={styles.labels}>
        {items.map(item => (
          <span key={item.label} style={{flexGrow: item.text.replace('.', '').length}}>
            {item.label}
          </span>
        ))}
      </div>
      <div className={styles.window}>
        {items.map(item => (
          <span key={item.label} role="img" aria-label={item.name ?? `${item.label} ${item.text.trim()}`}>
            <Digits text={item.text} />
          </span>
        ))}
        {children}
      </div>
    </div>
  );
}

// A whole number with its leading zeros, as the device shows them: 9 is 009.
export const padded = (value: number, length = 3) => String(Math.round(value)).padStart(length, '0');
