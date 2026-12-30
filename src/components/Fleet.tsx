import {useState} from 'react';
import {isStrung, useGear, type Piece, type StrungType} from '../gear';
import {dayKey} from '../practiceLog';
import {GearForm} from './GearForm';
import {GearPhoto} from './GearPhoto';
import {GuitarArt} from './GuitarArt';
import {padded, Readout} from './Readout';
import styles from './Fleet.module.css';

// Rough string-life windows in days, per instrument type. Acoustic strings dull
// fastest (oxidation), bass strings can last the longest. Used to nudge a
// restring, not a hard rule.
const RESTRING_LIFE: Record<StrungType, {fresh: number; aging: number}> = {
  acoustic: {fresh: 60, aging: 120},
  electric: {fresh: 90, aging: 180},
  bass: {fresh: 240, aging: 480},
};

function daysSince(iso: string): number {
  // Never under 0: just after midnight here it is still the day before in UTC.
  return Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 86_400_000));
}

// A coarse "N yr M mo" (or "N days" under a month) span between two dates.
function humanSpan(fromISO: string, toISO: string): string {
  const from = new Date(fromISO);
  const to = new Date(toISO);
  let months = (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth());
  if (to.getDate() < from.getDate()) months--;
  if (months < 1) {
    const days = Math.max(0, Math.round((to.getTime() - from.getTime()) / 86_400_000));
    return `${days} day${days === 1 ? '' : 's'}`;
  }
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const yearPart = years ? `${years} yr` : '';
  const monthPart = rest ? `${rest} mo` : '';
  return [yearPart, monthPart].filter(Boolean).join(' ');
}

function restringStatus(type: StrungType, days: number): {level: string; label: string} {
  const life = RESTRING_LIFE[type];
  if (days <= life.fresh) return {level: 'fresh', label: 'Fresh strings'};
  if (days <= life.aging) return {level: 'aging', label: 'Getting worn'};
  return {level: 'overdue', label: 'Time to restring'};
}

// A per-instrument string-change log: shows how long since the strings were last
// fitted, with an age-based restring nudge, and a key for a new set.
function StringLog({
  type,
  date,
  previousFitted,
  onRestring,
}: {
  type: StrungType;
  date?: string;
  previousFitted?: string;
  onRestring: () => void;
}) {
  const restringKey = (
    <button className={`key ${styles.action}`} onClick={onRestring}>
      Restrung today
    </button>
  );
  if (!date) return <div className={styles.strings}>{restringKey}</div>;
  const days = daysSince(date);
  const status = restringStatus(type, days);
  const fitted = new Date(date).toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});
  const oldAge = previousFitted ? humanSpan(previousFitted, date) : null;
  return (
    <div className={styles.strings}>
      <div className={styles.stringsHead}>
        <span className={styles.stringsTitle}>Strings</span>
        <span className={`${styles.badge} ${styles[status.level]}`}>
          {status.label} · {days === 0 ? 'today' : `${days} day${days === 1 ? '' : 's'} old`}
        </span>
      </div>
      <span className={styles.stringsDate}>
        Fitted {fitted}
        {oldAge ? ` · old set was ${oldAge} old` : ''}
      </span>
      {days > 0 && restringKey}
    </div>
  );
}

// Its photo, else a drawing of it, else nothing.
function Picture({piece}: {piece: Piece}) {
  if (piece.photo) return <GearPhoto className={styles.photo} id={piece.photo} name={piece.name} />;
  if (isStrung(piece.type) || piece.type === 'amp') return <GuitarArt type={piece.type} color={piece.color} />;
  return null;
}

export function Fleet() {
  const {pieces, problem, refresh, savePiece, removePiece, restring} = useGear();
  // The piece in the form, null for a new one, undefined while it is closed.
  const [editing, setEditing] = useState<Piece | null>();
  const [failed, setFailed] = useState<string | null>(null);

  const logRestring = async (piece: Piece) => {
    if (!window.confirm(`New strings on the ${piece.name} today?`)) return;
    setFailed(null);
    try {
      await restring(piece.id, dayKey(new Date()));
    } catch (error) {
      setFailed(`Not saved. ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const total = (pieces ?? []).reduce((sum, piece) => sum + (piece.price ?? 0), 0);
  const instrumentCount = (pieces ?? []).filter(piece => isStrung(piece.type)).length;
  return (
    <div className={styles.fleet}>
      {pieces && (
        <div className={styles.summary}>
          <Readout
            items={[{label: 'Guitars', text: padded(instrumentCount), name: `${instrumentCount} instruments`}]}
          />
          <Readout
            items={[{label: 'Total paid, €', text: padded(total, 5), name: `€${Math.round(total)} paid in all`}]}
          />
          <button className={`key ${styles.action} ${styles.add}`} onClick={() => setEditing(null)}>
            Add
          </button>
        </div>
      )}
      <p className={styles.note} role="status">
        {failed ?? (problem && (pieces ? `${problem}: showing the list kept on this device` : problem))}
        {!pieces && !problem && 'Loading...'}
        {!pieces && problem && (
          <button className={`key ${styles.action}`} onClick={() => void refresh()}>
            Try again
          </button>
        )}
        {pieces?.length === 0 && !problem && 'No gear yet'}
      </p>
      {pieces?.map(piece => (
        <section className={styles.card} key={piece.id}>
          <div className={styles.head}>
            <Picture piece={piece} />
            <div className={styles.title}>
              <h2 className="as-written">{piece.name}</h2>
              <span className={styles.kind}>{piece.kind}</span>
            </div>
            <button
              className={`key ${styles.action} ${styles.edit}`}
              aria-label={`Edit ${piece.name}`}
              onClick={() => setEditing(piece)}
            >
              Edit
            </button>
          </div>
          {piece.blurb && <p className={`as-written ${styles.blurb}`}>{piece.blurb}</p>}
          <dl className={styles.specs}>
            {piece.specs.map((spec, index) => (
              <div className={styles.spec} key={index}>
                <dt>{spec.label}</dt>
                <dd className="as-written">{spec.value}</dd>
              </div>
            ))}
            {piece.bought && (
              <div className={styles.spec}>
                <dt>Bought</dt>
                <dd>{piece.bought}</dd>
              </div>
            )}
            {piece.price !== undefined && (
              <div className={styles.spec}>
                <dt>Paid</dt>
                <dd>€{piece.price.toLocaleString('en-US')}</dd>
              </div>
            )}
          </dl>
          {isStrung(piece.type) && (
            <StringLog
              type={piece.type}
              date={piece.restrung}
              previousFitted={piece.previousFitted}
              onRestring={() => void logRestring(piece)}
            />
          )}
        </section>
      ))}
      {editing !== undefined && (
        <GearForm piece={editing} onSave={savePiece} onRemove={removePiece} onClose={() => setEditing(undefined)} />
      )}
    </div>
  );
}
