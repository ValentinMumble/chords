import {useCallback, useEffect, useRef, useState} from 'react';
import {readOwnerKey, refuseOwnerKey} from './practiceLog';

// The owner's gear: kept in Redis behind /api/gear, which answers only to the
// owner's key, so visitors get no Gear tab. The last list read stays on this
// device, photos included, so the page opens at once and offline.
export type StrungType = 'acoustic' | 'electric' | 'bass';
export type GearType = StrungType | 'amp' | 'speaker' | 'cd' | 'other';

export const GEAR_TYPES: {type: GearType; label: string}[] = [
  {type: 'acoustic', label: 'Acoustic'},
  {type: 'electric', label: 'Electric'},
  {type: 'bass', label: 'Bass'},
  {type: 'amp', label: 'Amp'},
  {type: 'speaker', label: 'Speaker'},
  {type: 'cd', label: 'CD player'},
  {type: 'other', label: 'Other'},
];

// Gear with strings to change; the rest is not counted as an instrument.
export function isStrung(type: GearType | ''): type is StrungType {
  return type === 'acoustic' || type === 'electric' || type === 'bass';
}

export interface Spec {
  label: string;
  value: string;
}

export interface Piece {
  id: string;
  name: string;
  kind: string;
  type: GearType;
  // For the drawing shown without a photo.
  color?: string;
  // The photo's id, for /api/gear?photo=.
  photo?: string;
  // In euros.
  price?: number;
  // As typed: "12 Mar 2020", "July 2005".
  bought?: string;
  // The day the strings were fitted, and the day the set before them was (YYYY-MM-DD).
  restrung?: string;
  previousFitted?: string;
  blurb: string;
  specs: Spec[];
}

// A piece as the form sends it: without an id it is a new one. The photo is a new
// one in base64, null to take it off, or left out to keep the one there.
export type PieceDraft = Omit<Piece, 'id' | 'photo' | 'color' | 'previousFitted'> & {
  id?: string;
  photo?: string | null;
};

// "12,50", "€1 299" or "12.5" as a number; undefined when empty, null when it is not one.
export function parsePrice(typed: string): number | null | undefined {
  const text = typed.replace(/[\s€]/g, '');
  if (!text) return undefined;
  return /^\d{1,6}([.,]\d{1,2})?$/.test(text) ? Number(text.replace(',', '.')) : null;
}

// The details as typed, one "Body: Pine" a line; null when a line has no name or no value.
export function parseSpecs(typed: string): Spec[] | null {
  const specs: Spec[] = [];
  for (const line of typed.split('\n')) {
    if (!line.trim()) continue;
    const colon = line.indexOf(':');
    const [label, value] = [line.slice(0, Math.max(0, colon)).trim(), line.slice(colon + 1).trim()];
    if (!label || !value) return null;
    specs.push({label, value});
  }
  return specs;
}

export const writeSpecs = (specs: Spec[]) => specs.map(({label, value}) => `${label}: ${value}`).join('\n');

const LIST_KEY = 'gear:list';
// Its name is also in sw/sw.js, which keeps it across deploys.
const PHOTOS = 'chords-gear';
const API = '/api/gear';
const photoAddress = (id: string) => `${API}?photo=${id}`;

function keptPieces(): Piece[] | null {
  try {
    return JSON.parse(localStorage.getItem(LIST_KEY) ?? 'null') as Piece[] | null;
  } catch {
    return null;
  }
}

async function openPhotos(): Promise<Cache | null> {
  try {
    return await caches.open(PHOTOS);
  } catch {
    // no storage (private mode, plain http): photos come from the network each time
    return null;
  }
}

async function keep(pieces: Piece[]): Promise<void> {
  try {
    localStorage.setItem(LIST_KEY, JSON.stringify(pieces));
  } catch {
    // storage unavailable: the list just isn't kept
  }
  const used = new Set(pieces.map(piece => piece.photo && photoAddress(piece.photo)));
  const cache = await openPhotos();
  for (const request of (await cache?.keys()) ?? []) {
    const {pathname, search} = new URL(request.url);
    if (!used.has(pathname + search)) await cache?.delete(request);
  }
}

// Takes the gear off this device, for when it no longer has the key.
export async function forgetGear(): Promise<void> {
  try {
    localStorage.removeItem(LIST_KEY);
    await caches.delete(PHOTOS);
  } catch {
    // storage unavailable: nothing was kept
  }
}

async function send(address: string, method: string, body?: object): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(address, {
      method,
      headers: {Authorization: `Bearer ${readOwnerKey() ?? ''}`, ...(body && {'Content-Type': 'application/json'})},
      body: body && JSON.stringify(body),
      cache: 'no-store',
      // A photo goes up with its piece: slow on a phone away from home.
      signal: AbortSignal.timeout(30_000),
    });
  } catch {
    throw new Error('No connection to Chords');
  }
  if (response.status === 401) refuseOwnerKey();
  return response;
}

async function askGear(method: string, query = '', body?: object): Promise<Piece[]> {
  const response = await send(API + query, method, body);
  const answer = (await response.json().catch(() => null)) as {pieces?: Piece[]; error?: string} | null;
  // A page where the list should be (a hotel's Wi-Fi login) is an error too.
  if (!response.ok || !answer?.pieces) throw new Error(answer?.error ?? 'The server did not answer');
  return answer.pieces;
}

export async function readPhoto(id: string): Promise<Blob | null> {
  const address = photoAddress(id);
  const cache = await openPhotos();
  const kept = await cache?.match(address);
  if (kept) return kept.blob();
  const response = await send(address, 'GET');
  if (!response.ok) return null;
  await cache?.put(address, response.clone());
  return response.blob();
}

export function useGear() {
  const [pieces, setPieces] = useState(keptPieces);
  const [problem, setProblem] = useState<string | null>(null);
  const latest = useRef(0);

  // Asks, then shows the list answered, unless something newer was asked meanwhile.
  const ask = useCallback(async (method: string, query?: string, body?: object) => {
    const turn = ++latest.current;
    const answer = await askGear(method, query, body);
    if (turn !== latest.current) return;
    setPieces(answer);
    setProblem(null);
    void keep(answer);
  }, []);

  const refresh = useCallback(async () => {
    try {
      await ask('GET');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }, [ask]);
  useEffect(() => void refresh(), [refresh]);

  return {
    pieces,
    problem,
    refresh,
    savePiece: (draft: PieceDraft) => ask('PUT', '', draft),
    removePiece: (id: string) => ask('DELETE', `?id=${encodeURIComponent(id)}`),
    restring: (id: string, day: string) => ask('POST', '', {id, restrung: day}),
  };
}
