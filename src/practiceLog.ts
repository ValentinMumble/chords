import {useEffect, useState, useSyncExternalStore} from 'react';

// Time spent playing each Practice card: seconds per day, by card id. Enough for
// today's time, the total and streaks. Kept on this device (localStorage) and,
// once the owner's key is set (/#owner=<key>), in Redis through /api/practice,
// so every device adds to one log. New time waits in a queue until the server
// takes it; the log shown is then the server's plus what is still queued.
export type PracticeLog = Record<string, Record<string, number>>;

export interface PracticeEntry {
  id: string;
  day: string;
  seconds: number;
}

const STORAGE_KEY = 'practice:log';
const PENDING_KEY = 'practice:pending';
// Set once this device's earlier, local-only history was queued for the server.
const UPLOADED_KEY = 'practice:uploaded';
// When the server last took and gave the log, in milliseconds.
const SYNCED_KEY = 'practice:synced-at';
const OWNER_KEY = 'owner-key';
const API = '/api/practice';
const CHANGE_EVENT = 'practice-log-change';
// Days kept per card; older ones are dropped so the log stays small.
const KEEP_DAYS = 400;

// A local calendar day as YYYY-MM-DD (the user's day, not UTC's).
export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function readLog(): PracticeLog {
  return readJson<PracticeLog>(STORAGE_KEY, {});
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage unavailable (private mode, quota): the time just isn't kept
  }
}

// The log with the entries added, each card keeping its last KEEP_DAYS days.
export function withEntries(log: PracticeLog, entries: PracticeEntry[]): PracticeLog {
  const result: PracticeLog = {...log};
  for (const {id, day, seconds} of entries) {
    const days = {...result[id]};
    days[day] = (days[day] ?? 0) + seconds;
    const kept = Object.keys(days).sort().slice(-KEEP_DAYS);
    result[id] = Object.fromEntries(kept.map(key => [key, days[key]]));
  }
  return result;
}

// Every day of the log as one entry each.
export function entriesOf(log: PracticeLog): PracticeEntry[] {
  return Object.entries(log).flatMap(([id, days]) =>
    Object.entries(days).map(([day, seconds]) => ({id, day, seconds})),
  );
}

function saveLog(log: PracticeLog): void {
  writeJson(STORAGE_KEY, log);
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function addPractice(id: string, seconds: number, date = new Date()): void {
  const entry = {id, day: dayKey(date), seconds};
  saveLog(withEntries(readLog(), [entry]));
  writeJson(PENDING_KEY, [...readJson<PracticeEntry[]>(PENDING_KEY, []), entry]);
  void syncPractice();
}

// Keeps the owner's key from a /#owner=<key> address and takes it out of the
// address bar. Called once, before the app reads the address.
export function takeOwnerKey(): void {
  const match = /^#owner=(.+)$/.exec(window.location.hash);
  if (!match) return;
  setOwnerKey(decodeURIComponent(match[1]));
  history.replaceState(null, '', window.location.pathname + window.location.search);
}

export function readOwnerKey(): string | null {
  try {
    return localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export const hasOwnerKey = () => !!readOwnerKey();

function onChange(listener: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener('storage', listener);
  };
}

// Whether this device is the owner's, kept fresh as the key is given or refused.
export const useHasOwnerKey = () => useSyncExternalStore(onChange, hasOwnerKey);

// How the last try to sync ended, and whether one is running now.
export type SyncState = 'off' | 'refused' | 'waiting' | 'synced' | 'offline' | 'failed';
let lastSync: 'refused' | 'synced' | 'offline' | 'failed' | null = null;
let busy = false;

function setSync(state: typeof lastSync, running: boolean): void {
  lastSync = state;
  busy = running;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export interface SyncStatus {
  state: SyncState;
  busy: boolean;
  // When this device last synced (milliseconds), or null.
  at: number | null;
  // Seconds played here that the server does not have yet.
  unsent: number;
}

function readSync(): SyncStatus {
  const state = hasOwnerKey() ? (lastSync ?? 'waiting') : 'refused' === lastSync ? 'refused' : 'off';
  const unsent = readJson<PracticeEntry[]>(PENDING_KEY, []).reduce((sum, entry) => sum + entry.seconds, 0);
  return {state, busy, at: readJson<number | null>(SYNCED_KEY, null), unsent};
}

// The sync in plain words: "Synced at 15:52", "No connection. 12 min not sent yet".
export function describeSync({state, busy: running, at, unsent}: SyncStatus, now = new Date()): string {
  if ('off' === state) return 'Not syncing: kept on this device only';
  if ('refused' === state) return 'Not syncing: the key was refused';
  if ('waiting' === state || (running && 'synced' !== state)) return 'Syncing...';
  const date = null === at ? null : new Date(at);
  const time = date?.toLocaleTimeString('en-GB', {hour: '2-digit', minute: '2-digit'});
  const day = date?.toLocaleDateString('en-GB', {day: 'numeric', month: 'short'});
  const when = date && (dayKey(date) === dayKey(now) ? `at ${time}` : `on ${day} at ${time}`);
  if ('synced' === state) return when ? `Synced ${when}` : 'Synced';
  const problem = 'offline' === state ? 'Not syncing: no connection' : 'Not syncing: server error';
  return [problem, unsent > 0 && `${formatDuration(unsent)} not sent yet`, when && `last synced ${when}`]
    .filter(Boolean)
    .join(' · ');
}

// Keeps the owner's key on this device (null forgets it) and syncs with it.
export function setOwnerKey(key: string | null): void {
  try {
    if (key) localStorage.setItem(OWNER_KEY, key.trim());
    else localStorage.removeItem(OWNER_KEY);
  } catch {
    // storage unavailable: the log stays on this device
  }
  setSync(null, false);
  if (key) void syncPractice();
}

// Takes the key from the address, syncs now, and again on coming back online or
// to the front (another device may have added time meanwhile).
export function startPracticeSync(): void {
  takeOwnerKey();
  void syncPractice();
  window.addEventListener('online', () => void syncPractice());
  document.addEventListener('visibilitychange', () => {
    if ('visible' === document.visibilityState) void syncPractice();
  });
}

let syncing: Promise<void> | null = null;
let again = false;

// Sends the queued time to the server, then shows the server's log plus
// whatever is still queued. No key or no network: the queue waits for the next
// try (after the next practice, on opening, on coming back online or to the
// front). The send uses keepalive, so it finishes even if the page is closing.
export function syncPractice(): Promise<void> {
  if (!hasOwnerKey()) return Promise.resolve();
  if (syncing) {
    again = true;
    return syncing;
  }
  syncing = (async () => {
    try {
      do {
        again = false;
        setSync(lastSync, true);
        setSync(await syncOnce(), false);
      } while (again);
    } finally {
      syncing = null;
    }
  })();
  return syncing;
}

// A key the server refuses is forgotten, so the app asks for it again.
function refuseKey(): 'refused' {
  localStorage.removeItem(OWNER_KEY);
  return 'refused';
}

// The same, when another part of the app is refused.
export function refuseOwnerKey(): void {
  setSync(refuseKey(), false);
}

async function syncOnce(): Promise<typeof lastSync> {
  try {
    const key = localStorage.getItem(OWNER_KEY);
    if (!key) return lastSync;
    const headers = {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'};
    if (!localStorage.getItem(UPLOADED_KEY)) {
      // First sync on this device: its local-only history goes up once. The
      // local log already holds the queued time, so it replaces the queue.
      writeJson(PENDING_KEY, entriesOf(readLog()));
      localStorage.setItem(UPLOADED_KEY, new Date().toISOString());
    }
    const sent = readJson<PracticeEntry[]>(PENDING_KEY, []);
    if (0 < sent.length) {
      const response = await fetch(API, {
        method: 'POST',
        headers,
        body: JSON.stringify({entries: sent}),
        keepalive: true,
      });
      if (401 === response.status) return refuseKey();
      if (!response.ok) return 'failed';
      // Entries queued while this one was on its way stay queued.
      writeJson(PENDING_KEY, readJson<PracticeEntry[]>(PENDING_KEY, []).slice(sent.length));
    }
    if ('hidden' === document.visibilityState) return lastSync;
    const response = await fetch(API, {headers, cache: 'no-store', signal: AbortSignal.timeout(15000)});
    if (401 === response.status) return refuseKey();
    if (!response.ok) return 'failed';
    const {log} = (await response.json()) as {log: PracticeLog};
    saveLog(withEntries(log, readJson<PracticeEntry[]>(PENDING_KEY, [])));
    writeJson(SYNCED_KEY, Date.now());
    return 'synced';
  } catch (error) {
    // The queue waits. A page where the log should be means the server is the problem.
    return error instanceof SyntaxError ? 'failed' : 'offline';
  }
}

// Days played in a row, ending today, or yesterday so a streak isn't lost
// before you've had the chance to play today.
export function streak(days: Iterable<string>, date = new Date()): number {
  const played = new Set(days);
  const back = (count: number) => dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - count));
  let offset = played.has(back(0)) ? 0 : 1;
  let count = 0;
  while (played.has(back(offset))) {
    count += 1;
    offset += 1;
  }
  return count;
}

export interface PracticeStats {
  today: number;
  total: number;
  streak: number;
}

// Today's seconds, all-time seconds and the streak, over the given days.
export function stats(days: Record<string, number>, date = new Date()): PracticeStats {
  const values = Object.values(days);
  return {
    today: days[dayKey(date)] ?? 0,
    total: values.reduce((sum, seconds) => sum + seconds, 0),
    streak: streak(Object.keys(days), date),
  };
}

// All cards' days merged into one, for the overall summary.
export function mergeDays(log: PracticeLog): Record<string, number> {
  const merged: Record<string, number> = {};
  Object.values(log).forEach(days =>
    Object.entries(days).forEach(([day, seconds]) => {
      merged[day] = (merged[day] ?? 0) + seconds;
    }),
  );
  return merged;
}

// "45 s", "12 min", "1 h 05".
export function formatDuration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)} s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
}

// The log, kept fresh as tabs record time (here or in another browser tab).
export function usePracticeLog(): PracticeLog {
  const [log, setLog] = useState(readLog);
  useEffect(() => {
    return onChange(() => setLog(readLog()));
  }, []);
  return log;
}

// Whether the log is syncing, kept fresh the same way.
export function useSyncStatus(): SyncStatus {
  const [status, setStatus] = useState(readSync);
  useEffect(() => {
    const refresh = () => setStatus(readSync());
    refresh();
    return onChange(refresh);
  }, []);
  return status;
}
