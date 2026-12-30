import {beforeEach, describe, expect, it, vi} from 'vitest';

/** The database, for the test: names and values in memory. */
const {kept} = vi.hoisted(() => ({kept: new Map<string, unknown>()}));

vi.mock('@upstash/redis', () => ({
  Redis: class {
    async get(key: string) {
      return structuredClone(kept.get(key) ?? null);
    }
    async set(key: string, value: unknown) {
      kept.set(key, structuredClone(value));
    }
    async del(key: string) {
      kept.delete(key);
    }
  },
}));

import {DELETE, GET, POST, PUT} from '../gear';

type Route = (request: Request) => Promise<Response>;

const ask = async (route: Route, method: string, body?: object, query = '', key = 'the-key') => {
  const response = await route(
    new Request(`https://chords.test/api/gear${query}`, {
      method,
      headers: {authorization: `Bearer ${key}`},
      body: body && JSON.stringify(body),
    }),
  );
  return {status: response.status, answer: (await response.json()) as any};
};

const PIECE = {
  name: 'Acme One',
  kind: 'Electric',
  type: 'electric',
  price: 12.5,
  bought: '2020',
  restrung: '2026-01-02',
  blurb: 'Fine',
  specs: [{label: 'Body', value: 'Pine'}],
};
const pictureOf = (text: string) => Buffer.from(`RIFF${text}`).toString('base64');
const photoKeys = () => [...kept.keys()].filter(key => key.startsWith('chords:gear:photo:'));

beforeEach(() => {
  kept.clear();
  vi.stubEnv('OWNER_KEY', 'the-key');
  vi.stubEnv('KV_REST_API_URL', 'https://redis.test');
  vi.stubEnv('KV_REST_API_TOKEN', 'token');
});

describe('/api/gear', () => {
  it('answers only the owner, whatever is asked', async () => {
    await ask(PUT, 'PUT', PIECE);
    const calls: [Route, string, object?, string?][] = [
      [GET, 'GET'],
      [GET, 'GET', undefined, '?photo=0123456789ab'],
      [PUT, 'PUT', PIECE],
      [POST, 'POST', {id: 'acme-one', restrung: '2026-02-03'}],
      [DELETE, 'DELETE', undefined, '?id=acme-one'],
    ];
    for (const [route, method, body, query] of calls) {
      expect(await ask(route, method, body, query, 'another')).toEqual({status: 401, answer: {error: 'Not allowed'}});
    }
    expect((await ask(GET, 'GET')).answer.pieces).toEqual([{...PIECE, id: 'acme-one'}]);
  });

  it('adds a piece last, numbers an id already taken, and gives its photo back', async () => {
    const {answer} = await ask(PUT, 'PUT', {...PIECE, photo: pictureOf('one')});
    expect((await ask(PUT, 'PUT', PIECE)).answer.pieces.map((piece: {id: string}) => piece.id)).toEqual([
      'acme-one',
      'acme-one-2',
    ]);
    const photo = await GET(
      new Request(`https://chords.test/api/gear?photo=${answer.pieces[0].photo}`, {
        headers: {authorization: 'Bearer the-key'},
      }),
    );
    expect(photo.headers.get('content-type')).toBe('image/webp');
    expect(await photo.text()).toBe('RIFFone');
  });

  it('changes one piece, keeping its place and photo, and drops a photo nothing shows', async () => {
    await ask(PUT, 'PUT', {...PIECE, photo: pictureOf('shared')});
    await ask(PUT, 'PUT', {...PIECE, photo: pictureOf('shared')});
    const {answer} = await ask(PUT, 'PUT', {...PIECE, id: 'acme-one', name: 'Acme Two', bought: '', price: undefined});
    expect(answer.pieces[0]).toMatchObject({id: 'acme-one', name: 'Acme Two', photo: expect.any(String)});
    expect(answer.pieces[0]).not.toHaveProperty('bought');
    expect(answer.pieces[0]).not.toHaveProperty('price');
    await ask(PUT, 'PUT', {...PIECE, id: 'acme-one', photo: null});
    expect(photoKeys()).toHaveLength(1);
    await ask(DELETE, 'DELETE', undefined, '?id=acme-one-2');
    expect(photoKeys()).toHaveLength(0);
  });

  it('logs new strings once a day, and keeps when the old set was fitted', async () => {
    await ask(PUT, 'PUT', PIECE);
    const restring = async (restrung: string) => (await ask(POST, 'POST', {id: 'acme-one', restrung})).answer.pieces[0];
    const fitted = {restrung: '2026-06-07', previousFitted: '2026-01-02'};
    expect(await restring('2026-06-07')).toMatchObject(fitted);
    expect(await restring('2026-06-07')).toMatchObject(fitted);
    expect((await ask(PUT, 'PUT', {...PIECE, ...fitted, id: 'acme-one'})).answer.pieces[0]).toMatchObject(fitted);
    const amp = (await ask(PUT, 'PUT', {...PIECE, type: 'amp'})).answer.pieces[1];
    expect(amp).not.toHaveProperty('restrung');
    expect((await ask(POST, 'POST', {id: amp.id, restrung: '2026-06-07'})).status).toBe(404);
  });

  it('refuses what it cannot keep, and changes nothing', async () => {
    await ask(PUT, 'PUT', PIECE);
    const before = structuredClone(kept);
    const refused: [object, number][] = [
      [{...PIECE, name: ' '}, 400],
      [{...PIECE, type: 'drum'}, 400],
      [{...PIECE, price: '12'}, 400],
      [{...PIECE, price: -1}, 400],
      [{...PIECE, restrung: 'June'}, 400],
      [{...PIECE, specs: 'Pine'}, 400],
      [{...PIECE, blurb: 'a'.repeat(601)}, 400],
      [{...PIECE, id: 'not-there'}, 404],
      [{...PIECE, photo: Buffer.from('<svg>').toString('base64')}, 400],
      [{...PIECE, photo: pictureOf('a'.repeat(1_500_001))}, 413],
    ];
    for (const [body, status] of refused) expect((await ask(PUT, 'PUT', body)).status).toBe(status);
    expect((await ask(DELETE, 'DELETE', undefined, '?id=not-there')).status).toBe(404);
    expect(kept).toEqual(before);
  });
});
