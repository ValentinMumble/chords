import {createHash} from 'node:crypto';
import type {Redis} from '@upstash/redis';
import {forOwner, HttpError, json, redis} from './_lib/server.js';

/**
 * The owner's gear, only here (never in this public repo) and changed from the Gear page's form. One small JSON list,
 * and each photo apart as base64, so the list stays small; a photo's id is a hash of the picture, so it never changes.
 * Every call needs the owner's key (OWNER_KEY as a bearer token).
 *
 * GET answers `{pieces}`, or with `?photo=<id>` that photo.
 * PUT adds a piece, or with an `id` changes that one. POST `{id, restrung}` logs a new set of strings.
 * DELETE `?id=` removes one, with its photo. All three answer the whole list.
 */

const GEAR = 'chords:gear';
const photoKey = (id: string) => `chords:gear:photo:${id}`;
/** The form sends them at 600px: well under this. */
const MAX_PHOTO_BYTES = 1_500_000;
const STRUNG = ['acoustic', 'electric', 'bass'];
const TYPES = [...STRUNG, 'amp', 'speaker', 'cd', 'other'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;

interface Piece {
  id: string;
  name: string;
  kind: string;
  type: string;
  /** For the drawing shown without a photo. */
  color?: string;
  photo?: string;
  price?: number;
  bought?: string;
  /** The day the strings were fitted, and the day the set before them was. */
  restrung?: string;
  previousFitted?: string;
  blurb: string;
  specs: {label: string; value: string}[];
}

const readPieces = async (store: Redis) => (await store.get<{pieces: Piece[]}>(GEAR))?.pieces ?? [];

/** Saves the list, then drops the photo given if no piece shows it any more. */
const save = async (store: Redis, pieces: Piece[], oldPhoto?: string) => {
  await store.set(GEAR, {pieces, updatedAt: new Date().toISOString()});
  if (oldPhoto && !pieces.some(piece => piece.photo === oldPhoto)) await store.del(photoKey(oldPhoto));
  return json({pieces});
};

const readBody = async (request: Request): Promise<Record<string, unknown>> => {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new HttpError(400, 'Expected a JSON object');
  return body as Record<string, unknown>;
};

const asText = (value: unknown, name: string, most: number): string => {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string' || value.length > most) throw new HttpError(400, `The ${name} is too long`);
  return value.trim();
};

const asDay = (value: unknown): string => {
  if (typeof value !== 'string' || !DAY.test(value) || Number.isNaN(Date.parse(value))) {
    throw new HttpError(400, 'This date cannot be read');
  }
  return value;
};

/** The type of a picture, from its first bytes, or null when it is not one a browser made. */
const pictureType = (bytes: Buffer) => {
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF') return 'image/webp';
  if (bytes.subarray(0, 4).toString('latin1') === '\x89PNG') return 'image/png';
  return bytes[0] === 0xff && bytes[1] === 0xd8 ? 'image/jpeg' : null;
};

/** An id from the name ("Acme One" gives acme-one), numbered when another piece has it. */
const newId = (name: string, pieces: Piece[]) => {
  const base =
    name
      .normalize('NFD')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 36)
      .replace(/^-+|-+$/g, '') || 'piece';
  let id = base;
  for (let count = 2; pieces.some(piece => piece.id === id); count++) id = `${base}-${count}`;
  return id;
};

export function GET(request: Request) {
  return forOwner(request, async () => {
    const photo = new URL(request.url).searchParams.get('photo');
    if (photo === null) return json({pieces: await readPieces(redis())});
    if (!/^[a-f0-9]{12}$/.test(photo)) throw new HttpError(400, 'Which photo?');
    const picture = await redis().get<string>(photoKey(photo));
    if (!picture) throw new HttpError(404, 'No such photo');
    const bytes = Buffer.from(picture, 'base64');
    // The page keeps its own copy (src/gear.ts), which it drops with the key.
    return new Response(bytes, {
      headers: {
        'Content-Type': pictureType(bytes) ?? 'application/octet-stream',
        'Cache-Control': 'private, no-store',
      },
    });
  });
}

/** The photo is a new one in base64, null to take it off, or left out to keep it. */
export function PUT(request: Request) {
  return forOwner(request, async () => {
    const given = await readBody(request);
    const name = asText(given.name, 'name', 80);
    const type = asText(given.type, 'type', 20);
    if (!name || !TYPES.includes(type)) throw new HttpError(400, 'It needs a name and a type');
    const {price} = given;
    if (price !== undefined && (typeof price !== 'number' || !(price >= 0 && price < 1_000_000))) {
      throw new HttpError(400, 'This price cannot be read');
    }
    if (!Array.isArray(given.specs) || given.specs.length > 30) throw new HttpError(400, 'Too many details');
    const specs = given.specs.map(spec => ({
      label: asText(spec?.label, 'detail', 40),
      value: asText(spec?.value, 'detail', 160),
    }));
    const kind = asText(given.kind, 'kind', 80);
    const blurb = asText(given.blurb, 'description', 600);
    const bought = asText(given.bought, 'date', 40);
    const restrung = given.restrung && STRUNG.includes(type) ? asDay(given.restrung) : undefined;
    const bytes = typeof given.photo === 'string' ? Buffer.from(given.photo, 'base64') : null;
    if (bytes && bytes.length > MAX_PHOTO_BYTES) throw new HttpError(413, 'This photo is too big');
    if (bytes && !pictureType(bytes)) throw new HttpError(400, 'This photo is not a WebP, PNG or JPEG');

    const store = redis();
    const pieces = await readPieces(store);
    const before = pieces.find(piece => piece.id === given.id);
    if (given.id !== undefined && !before) throw new HttpError(404, 'It was removed: open Gear again');

    let photo = given.photo === null ? undefined : before?.photo;
    if (bytes) {
      photo = createHash('sha256').update(bytes).digest('hex').slice(0, 12);
      await store.set(photoKey(photo), bytes.toString('base64'));
    }
    const piece: Piece = {
      id: before?.id ?? newId(name, pieces),
      name,
      kind,
      type,
      ...(before?.color && {color: before.color}),
      ...(photo && {photo}),
      ...(price !== undefined && {price}),
      ...(bought && {bought}),
      ...(restrung && {restrung}),
      ...(restrung && before?.previousFitted && {previousFitted: before.previousFitted}),
      blurb,
      specs,
    };
    return save(
      store,
      before ? pieces.map(other => (other === before ? piece : other)) : [...pieces, piece],
      before?.photo,
    );
  });
}

export function POST(request: Request) {
  return forOwner(request, async () => {
    const {id, restrung} = await readBody(request);
    const day = asDay(restrung);
    const store = redis();
    const pieces = await readPieces(store);
    const strung = pieces.find(piece => piece.id === id && STRUNG.includes(piece.type));
    if (!strung) throw new HttpError(404, 'It was removed: open Gear again');
    // Sent twice, the same set would become its own old one.
    if (strung.restrung === day) return json({pieces});
    const fitted = {...strung, restrung: day, ...(strung.restrung && {previousFitted: strung.restrung})};
    return save(
      store,
      pieces.map(piece => (piece === strung ? fitted : piece)),
    );
  });
}

export function DELETE(request: Request) {
  return forOwner(request, async () => {
    const id = new URL(request.url).searchParams.get('id');
    const store = redis();
    const pieces = await readPieces(store);
    const gone = pieces.find(piece => piece.id === id);
    if (!gone) throw new HttpError(404, 'It was already removed: open Gear again');
    return save(
      store,
      pieces.filter(piece => piece !== gone),
      gone.photo,
    );
  });
}
