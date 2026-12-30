import {createHash, timingSafeEqual} from 'node:crypto';
import {Redis} from '@upstash/redis';
import {countTraffic} from './traffic.js';

/** What the routes share: JSON answers, the owner's key and the shared Redis. */

export const json = (data: unknown, status = 200) =>
  Response.json(data, {status, headers: {'Cache-Control': 'no-store'}});

export const redis = () => {
  const url = process.env.KV_REST_API_URL;
  const token = process.env.KV_REST_API_TOKEN;
  if (!url || !token) throw new Error('The server is missing KV_REST_API_URL or KV_REST_API_TOKEN');
  countTraffic('chords', url, token);
  return new Redis({url, token});
};

/** True when the request carries the owner's key. Hashing first gives both sides the same length. */
export const isOwner = (request: Request) => {
  const expected = process.env.OWNER_KEY;
  const header = request.headers.get('authorization') ?? '';
  if (!expected || !header.startsWith('Bearer ')) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(header.slice(7)), digest(expected));
};

/** Thrown by a route to answer with this status and message. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Runs a route for the owner only; a thrown HttpError, or anything else that breaks, becomes a JSON error. */
export async function forOwner(request: Request, run: () => Promise<Response>): Promise<Response> {
  if (!isOwner(request)) return json({error: 'Not allowed'}, 401);
  try {
    return await run();
  } catch (error) {
    if (error instanceof HttpError) return json({error: error.message}, error.status);
    console.error(error);
    return json({error: 'Something went wrong on the server'}, 500);
  }
}
