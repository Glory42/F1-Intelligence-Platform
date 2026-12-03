import { describe, expect, it } from 'vitest';
import { escapeCsv, toCsv, toJson } from '@/components/data/exportTable';

describe('escapeCsv', () => {
  it('quotes commas, quotes and line breaks, and leaves plain values alone', () => {
    expect(escapeCsv('Verstappen, Max')).toBe('"Verstappen, Max"');
    expect(escapeCsv('He said "go"')).toBe('"He said ""go"""');
    expect(escapeCsv('line\nbreak')).toBe('"line\nbreak"');
    expect(escapeCsv(25)).toBe('25');
    expect(escapeCsv(null)).toBe('');
    expect(escapeCsv(undefined)).toBe('');
  });
});

describe('toCsv', () => {
  it('writes the visible labels as the header and CRLF rows', () => {
    const csv = toCsv(
      [{ key: 'pos', label: 'Pos' }, { key: 'driver', label: 'Driver' }],
      [{ pos: 1, driver: 'Max, "Mad" Max' }, { pos: 2, driver: 'Leclerc' }],
    );

    expect(csv).toBe('Pos,Driver\r\n1,"Max, ""Mad"" Max"\r\n2,Leclerc\r\n');
  });
});

describe('toJson', () => {
  it('keys values by the visible labels and keeps missing values null', () => {
    const json = toJson(
      [{ key: 'pos', label: 'Pos' }, { key: 'status', label: 'Status' }],
      [{ pos: 1, status: null }],
    );

    expect(JSON.parse(json)).toEqual([{ Pos: 1, Status: null }]);
  });
});
