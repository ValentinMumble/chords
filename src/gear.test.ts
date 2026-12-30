import {describe, expect, it} from 'vitest';
import {parsePrice, parseSpecs, writeSpecs} from './gear';

describe('parsePrice', () => {
  it('reads a comma, a dot, spaces and the euro sign', () => {
    expect(['12,50', '12.5', '€1 299', '0'].map(parsePrice)).toEqual([12.5, 12.5, 1299, 0]);
  });
  it('tells an empty field from one that is not a price', () => {
    expect(parsePrice(' ')).toBeUndefined();
    expect(['about 10', '1,299', '-5'].map(parsePrice)).toEqual([null, null, null]);
  });
});

describe('parseSpecs', () => {
  it('reads what writeSpecs writes, colons in a value included', () => {
    const specs = [
      {label: 'Body', value: 'Pine'},
      {label: 'Tuning', value: 'low to high: E A D G'},
    ];
    expect(parseSpecs(`\n${writeSpecs(specs)}\n`)).toEqual(specs);
    expect(parseSpecs('')).toEqual([]);
  });
  it('refuses a line without a name or a value', () => {
    expect(['Pine', ': Pine', 'Body:'].map(parseSpecs)).toEqual([null, null, null]);
  });
});
