import {describe, expect, it} from 'vitest';
import {dayKey, describeSync, entriesOf, formatDuration, mergeDays, stats, streak, withEntries} from './practiceLog';

const NOV_4 = new Date(2026, 10, 4, 21, 30);

describe('dayKey', () => {
  it('uses the local calendar day', () => {
    expect(dayKey(NOV_4)).toBe('2026-11-04');
  });
});

describe('streak', () => {
  it('counts days in a row up to today', () => {
    expect(streak(['2026-11-02', '2026-11-03', '2026-11-04'], NOV_4)).toBe(3);
  });

  it('keeps a streak that ended yesterday', () => {
    expect(streak(['2026-11-02', '2026-11-03'], NOV_4)).toBe(2);
  });

  it('stops at a missed day', () => {
    expect(streak(['2026-11-01', '2026-11-03', '2026-11-04'], NOV_4)).toBe(2);
    expect(streak(['2026-11-01', '2026-11-02'], NOV_4)).toBe(0);
  });

  it('crosses month ends', () => {
    expect(streak(['2026-10-31', '2026-11-01'], new Date(2026, 10, 1))).toBe(2);
  });
});

describe('stats', () => {
  it('sums today, the total and the streak', () => {
    expect(stats({'2026-11-03': 120, '2026-11-04': 90}, NOV_4)).toEqual({today: 90, total: 210, streak: 2});
  });
});

describe('mergeDays', () => {
  it('adds up the same day across cards', () => {
    expect(mergeDays({a: {'2026-11-04': 60}, b: {'2026-11-04': 30, '2026-11-03': 10}})).toEqual({
      '2026-11-04': 90,
      '2026-11-03': 10,
    });
  });
});

describe('formatDuration', () => {
  it.each([
    [45, '45 s'],
    [720, '12 min'],
    [3900, '1 h 05'],
  ])('%i s → %s', (seconds, expected) => {
    expect(formatDuration(seconds)).toBe(expected);
  });
});

describe('withEntries and entriesOf', () => {
  it('adds entries to their card and day', () => {
    const log = {scales: {'2026-12-10': 60}};
    const result = withEntries(log, [
      {id: 'scales', day: '2026-12-10', seconds: 30},
      {id: 'scales', day: '2026-12-11', seconds: 20},
      {id: 'legato', day: '2026-12-11', seconds: 5},
    ]);
    expect(result).toEqual({scales: {'2026-12-10': 90, '2026-12-11': 20}, legato: {'2026-12-11': 5}});
    expect(log).toEqual({scales: {'2026-12-10': 60}});
  });

  it('turns a log into entries and back', () => {
    const log = {scales: {'2026-12-10': 60, '2026-12-11': 20}, legato: {'2026-12-11': 5}};
    expect(entriesOf(log)).toHaveLength(3);
    expect(withEntries({}, entriesOf(log))).toEqual(log);
  });
});

describe('describeSync', () => {
  const now = new Date(2026, 11, 16, 18, 0);
  const at = new Date(2026, 11, 16, 15, 52).getTime();
  const status = {busy: false, at, unsent: 0};

  it('says when it last synced', () => {
    expect(describeSync({...status, state: 'synced'}, now)).toBe('Synced at 15:52');
    expect(describeSync({...status, state: 'synced'}, new Date(2026, 11, 17))).toBe('Synced on 16 Dec at 15:52');
  });
  it('says why it is not syncing, and what is still to send', () => {
    expect(describeSync({...status, state: 'off'}, now)).toBe('Not syncing: kept on this device only');
    expect(describeSync({...status, state: 'refused'}, now)).toBe('Not syncing: the key was refused');
    expect(describeSync({...status, state: 'offline', unsent: 720}, now)).toBe(
      'Not syncing: no connection · 12 min not sent yet · last synced at 15:52',
    );
  });
  it('keeps the last result on screen while a new sync runs', () => {
    expect(describeSync({...status, state: 'synced', busy: true}, now)).toBe('Synced at 15:52');
    expect(describeSync({...status, state: 'failed', busy: true}, now)).toBe('Syncing...');
  });
});
