import {useEffect, useRef, useState, type ChangeEvent, type FormEvent} from 'react';
import {
  GEAR_TYPES,
  isStrung,
  parsePrice,
  parseSpecs,
  writeSpecs,
  type GearType,
  type Piece,
  type PieceDraft,
} from '../gear';
import {useDrawer} from '../hooks/useDrawer';
import {dayKey} from '../practiceLog';
import {preparePhoto, type PreparedPhoto} from '../preparePhoto';
import {GearPhoto} from './GearPhoto';
import styles from './GearForm.module.css';

const startOf = (piece: Piece | null) => ({
  name: piece?.name ?? '',
  type: piece?.type ?? ('' as GearType | ''),
  kind: piece?.kind ?? '',
  blurb: piece?.blurb ?? '',
  price: piece?.price?.toString() ?? '',
  bought: piece
    ? (piece.bought ?? '')
    : new Date().toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'}),
  restrung: piece?.restrung ?? '',
  specs: writeSpecs(piece?.specs ?? []),
});
type Fields = ReturnType<typeof startOf>;

// The form for one piece of gear: a dialog, or on phones a drawer. Once something
// is changed only its keys close it, so nothing typed is lost to a swipe.
export function GearForm({
  piece,
  onSave,
  onRemove,
  onClose,
}: {
  // The piece to change, or null for a new one.
  piece: Piece | null;
  onSave: (draft: PieceDraft) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onClose: () => void;
}) {
  const [start] = useState(() => startOf(piece));
  const [fields, setFields] = useState(start);
  // The picture as picked, to prepare again with or without its background.
  const [picked, setPicked] = useState<File | null>(null);
  // The new photo; null once the one there is taken off, undefined while nothing changed.
  const [photo, setPhoto] = useState<PreparedPhoto | null>();
  const [canCut, setCanCut] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed =
    photo !== undefined || (Object.keys(start) as (keyof Fields)[]).some(key => fields[key] !== start[key]);
  const locked = changed || busy;
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useDrawer(dialog, locked);
  useEffect(() => dialog.current?.showModal(), []);

  const address = photo?.address;
  useEffect(() => () => void (address && URL.revokeObjectURL(address)), [address]);

  const set = (change: Partial<Fields>) => setFields(current => ({...current, ...change}));
  const fill = (key: keyof Fields) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    set({[key]: event.target.value});

  // One thing at a time, with what went wrong shown under the title.
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      setBusy(false);
    }
  };

  const prepare = (file: File, wantsCut: boolean) =>
    run(async () => {
      const prepared = await preparePhoto(file, wantsCut);
      setPhoto(prepared);
      setPicked(file);
      if (wantsCut) setCanCut(prepared.isCut);
    });

  const pick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // So the same picture can be picked again.
    event.target.value = '';
    if (file) void prepare(file, true);
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const {type, name, kind, blurb, bought} = fields;
    const price = parsePrice(fields.price);
    const specs = parseSpecs(fields.specs);
    if (!type) return setError('Pick a type');
    if (price === null) return setError('This price cannot be read: 129 or 129,50');
    if (!specs) return setError('Write each detail as "Body: Pine", one a line');
    const draft: PieceDraft = {
      ...(piece && {id: piece.id}),
      name,
      type,
      kind,
      blurb,
      price,
      bought,
      restrung: isStrung(type) ? fields.restrung : '',
      specs,
      ...(photo !== undefined && {photo: photo?.base64 ?? null}),
    };
    void run(async () => {
      await onSave(draft);
      close();
    });
  };

  const remove = () => {
    if (!piece || !window.confirm(`Remove ${piece.name} and its photo? This cannot be undone.`)) return;
    void run(async () => {
      await onRemove(piece.id);
      close();
    });
  };

  const hasPhoto = photo === undefined ? !!piece?.photo : photo !== null;
  const title = piece ? 'Edit gear' : 'Add gear';
  return (
    <dialog
      ref={dialog}
      className={`drawer ${styles.dialog}`}
      aria-label={title}
      onClose={onClose}
      onCancel={event => {
        // A file field's own cancel comes through here too.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (!locked) close();
      }}
      onClick={event => {
        if (event.target === event.currentTarget && !locked) close();
      }}
    >
      <header className={`drawer-bar ${styles.bar}`}>
        <button type="button" className={`key ${styles.action}`} disabled={busy} onClick={close}>
          Cancel
        </button>
        <h2>{title}</h2>
        <button type="submit" form="gear-form" className={`key key-blue ${styles.action}`} disabled={busy}>
          {busy ? 'Wait...' : 'Save'}
        </button>
        <p role="alert">{error}</p>
      </header>
      <form id="gear-form" className={styles.form} onSubmit={submit}>
        <div className={styles.photoRow}>
          <div className={styles.frame}>
            {address ? (
              <img className={styles.photo} src={address} alt="The new photo" />
            ) : (
              photo === undefined &&
              piece?.photo && <GearPhoto className={styles.photo} id={piece.photo} name={piece.name} />
            )}
          </div>
          <div className={styles.keys}>
            <label className="key">
              {hasPhoto ? 'Change photo' : 'Choose photo'}
              <input type="file" accept="image/*" disabled={busy} onChange={pick} />
            </label>
            {photo && picked && canCut && (
              <button
                type="button"
                className="key led-side"
                aria-pressed={photo.isCut}
                disabled={busy}
                onClick={() => void prepare(picked, !photo.isCut)}
              >
                Cut out
              </button>
            )}
            {hasPhoto && (
              <button
                type="button"
                className="key"
                disabled={busy}
                onClick={() => setPhoto(piece?.photo ? null : undefined)}
              >
                No photo
              </button>
            )}
          </div>
        </div>
        <label className={styles.field}>
          Name
          <input
            type="text"
            required
            pattern=".*\S.*"
            maxLength={80}
            autoCorrect="off"
            value={fields.name}
            onChange={fill('name')}
          />
        </label>
        <div className={styles.field} role="group" aria-label="Type">
          Type
          <div className={styles.keys}>
            {GEAR_TYPES.map(({type, label}) => (
              <button
                key={type}
                type="button"
                className="key led-side"
                aria-pressed={type === fields.type}
                onClick={() => set({type})}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <label className={styles.field}>
          What it is
          <input
            type="text"
            maxLength={80}
            placeholder="Electric guitar · Sunburst"
            value={fields.kind}
            onChange={fill('kind')}
          />
        </label>
        <div className={styles.pair}>
          <label className={styles.field}>
            Bought
            <input type="text" maxLength={40} autoCorrect="off" value={fields.bought} onChange={fill('bought')} />
          </label>
          <label className={styles.field}>
            Paid, €
            <input type="text" inputMode="decimal" maxLength={12} value={fields.price} onChange={fill('price')} />
          </label>
        </div>
        {isStrung(fields.type) && (
          <label className={styles.field}>
            Strings fitted
            <input type="date" max={dayKey(new Date())} value={fields.restrung} onChange={fill('restrung')} />
          </label>
        )}
        <label className={styles.field}>
          Description
          <textarea rows={4} maxLength={600} value={fields.blurb} onChange={fill('blurb')} />
        </label>
        <label className={styles.field}>
          Details, one a line
          <textarea
            rows={6}
            maxLength={4000}
            placeholder={'Body: Pine\nScale: 25.5"'}
            value={fields.specs}
            onChange={fill('specs')}
          />
        </label>
        {piece && (
          <button type="button" className={`key ${styles.remove}`} disabled={busy} onClick={remove}>
            Remove
          </button>
        )}
      </form>
    </dialog>
  );
}
