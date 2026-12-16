import {createHash, timingSafeEqual} from 'node:crypto';
import {Redis} from '@upstash/redis';
import {countTraffic} from './_lib/traffic.js';

/**
 * The practice log, kept in the shared Redis so every device adds to the same one. One hash: field
 * `<card id>|<YYYY-MM-DD>`, value the seconds played that day. Only the owner (OWNER_KEY as a bearer token) may read or
 * add to it.
 *
 * GET answers the whole log, `{log: {<card id>: {<day>: seconds}}}`.
 * POST `{entries: [{id, day, seconds}]}` adds each entry's seconds to its day.
 */

const LOG = 'chords:practice';
const MAX_ENTRIES = 5000;
const CARD_ID = /^[a-z0-9-]{1,60}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

type Log = Record<string, Record<string, number>>;
interface Entry {
  id: string;
  day: string;
  seconds: number;
}

const json = (data: unknown, status = 200) => Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});

const redis = () => {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('The server is missing KV_REST_API_URL or KV_REST_API_TOKEN');
  countTraffic('chords', url, token);
  return new Redis({url, token});
};

/** True when the request carries the owner's key. Hashing first gives both sides the same length. */
const isOwner = (request: Request) => {
  const expected = process.env.OWNER_KEY;
  const header = request.headers.get('authorization') ?? '';
  if (!expected || !header.startsWith('Bearer ')) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(header.slice(7)), digest(expected));
};

const isEntry = (value: unknown): value is Entry => {
  const entry = value as Entry;
  return (
    !!entry &&
    'string' === typeof entry.id &&
    CARD_ID.test(entry.id) &&
    'string' === typeof entry.day &&
    DAY.test(entry.day) &&
    Number.isInteger(entry.seconds) &&
    0 < entry.seconds &&
    entry.seconds <= 86400
  );
};

export async function GET(request: Request) {
  if (!isOwner(request)) return json({error: 'Not allowed'}, 401);
  const fields = (await redis().hgetall<Record<string, number>>(LOG)) ?? {};
  const log: Log = {};
  for (const [field, seconds] of Object.entries(fields)) {
    const [id, day] = field.split('|');
    log[id] = {...log[id], [day]: Number(seconds)};
  }
  return json({log});
}

export async function POST(request: Request) {
  if (!isOwner(request)) return json({error: 'Not allowed'}, 401);
  let entries: unknown;
  try {
    entries = ((await request.json()) as {entries?: unknown}).entries;
  } catch {
    return json({error: 'Expected JSON'}, 400);
  }
  if (!Array.isArray(entries) || MAX_ENTRIES < entries.length || !entries.every(isEntry)) {
    return json({error: 'Expected {entries: [{id, day, seconds}]}'}, 400);
  }
  if (0 < entries.length) {
    const pipeline = redis().pipeline();
    for (const {id, day, seconds} of entries) pipeline.hincrby(LOG, `${id}|${day}`, seconds);
    await pipeline.exec();
  }
  return json({added: entries.length});
}
