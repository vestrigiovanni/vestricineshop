import { describe, expect, it } from 'vitest';
import { fotoDi, raggruppa } from './gruppi';
import type { Giorno, HomeMovie } from './programma';

const film = (id: number): HomeMovie => ({ id, title: `Film ${id}`, subevents: [] });
const giorno = (dayKey: string, ...ids: number[]): Giorno => ({
  dayKey, slots: ids.map((id, i) => ({ movie: film(id), show: { id: i, date: `${dayKey}T1${i}:00:00.000Z` } })),
});

describe('i giorni con un film solo', () => {
  it('di fila diventano una voce, gli altri restano giorni', () => {
    const g = raggruppa([giorno('2027-01-02', 1, 2), giorno('2027-01-21', 9, 9), giorno('2027-01-22', 9), giorno('2027-01-23', 9)]);
    expect(g.map(x => [x.chiave, x.giorni.length, x.serie?.id ?? null])).toEqual([['2027-01-02', 1, null], ['2027-01-21', 3, 9]]);
  });
  it('due giorni non bastano, e un altro film in mezzo spezza la fila', () => {
    const g = raggruppa([giorno('2027-01-21', 9), giorno('2027-01-22', 9), giorno('2027-01-23', 9, 4), giorno('2027-01-24', 9)]);
    expect(g).toHaveLength(4);
    expect(g.every(x => x.serie === null)).toBe(true);
  });
  it('nessun giorno si perde', () => {
    const tutti = [giorno('a', 1), giorno('b', 1), giorno('c', 1), giorno('d', 2), giorno('e', 1, 2)];
    expect(raggruppa(tutti).flatMap(x => x.giorni.map(g => g.dayKey))).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(raggruppa([])).toEqual([]);
  });
});

describe('le foto di un film', () => {
  it('il fondale per primo, senza doppioni; senza foto, la locandina', () => {
    expect(fotoDi({ ...film(1), backdrop_path: '/a', extraBackdrops: ['/b', '/a'] })).toEqual(['/a', '/b']);
    expect(fotoDi({ ...film(1), poster_path: '/p' })).toEqual(['/p']);
    expect(fotoDi(film(1))).toEqual([]);
  });
});
