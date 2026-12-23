import { describe, expect, it } from 'vitest';
import { COLONNE, arcoOre, dividi, filmDellaSera, minuti, mosaico, perFilm, titoliDiCoda } from './cartellone';
import type { Giorno, HomeMovie, Slot } from './programma';

let id = 0;
const film = (title: string): HomeMovie => ({ id: ++id, title, subevents: [] });
const slot = (movie: HomeMovie, giorno: number, ora: string): Slot => ({ movie, show: { id: ++id, date: `2026-12-${String(giorno).padStart(2, '0')}T${ora}:00Z` } });
const ora = (s: { date: string }) => s.date.slice(11, 16);
const giorno = (n: number, slots: Slot[]): Giorno => ({ dayKey: `2026-12-${n}`, slots });

describe('chi va dove', () => {
  const f = film('A');
  const giorni = (n: number) => Array.from({ length: n }, (_, i) => giorno(i + 1, [slot(f, i + 1, '20:00')]));

  it('tre giorni al muro, tre al palinsesto, tre ai titoli di coda, il resto al fermo immagine', () => {
    const d = dividi(giorni(24));
    expect([d.muro.length, d.palinsesto.length, d.coda.length, d.fermo.length]).toEqual([3, 3, 3, 15]);
  });
  it('con pochi giorni non perde e non ripete niente', () => {
    for (let n = 1; n < 12; n++) {
      const g = giorni(n), d = dividi(g);
      expect([...d.muro, ...d.palinsesto, ...d.coda, ...d.fermo]).toEqual(g);
    }
  });
});

describe('i titoli di coda', () => {
  it('un film per riga con tutte le sue date, e il più lungo chiude da solo', () => {
    const a = film('A'), b = film('B'), lungo = film('Lungo');
    const g = [giorno(1, [slot(lungo, 1, '10:00'), slot(a, 1, '20:00')]), giorno(2, [slot(b, 2, '10:00'), slot(a, 2, '20:00')]),
      ...Array.from({ length: 7 }, (_, i) => giorno(i + 3, [slot(lungo, i + 3, '18:00')]))];
    const { voci, finale } = titoliDiCoda(g);
    expect(voci.map(v => [v.movie.title, v.shows.length])).toEqual([['A', 2], ['B', 1]]);
    expect(finale?.shows.length).toBe(8);
  });
  it('senza un film da tante date non c\'è finale', () => {
    const { voci, finale } = titoliDiCoda([giorno(1, [slot(film('A'), 1, '10:00')])]);
    expect(voci.length).toBe(1);
    expect(finale).toBeNull();
  });
  it('niente giorni, niente titoli', () => expect(titoliDiCoda([])).toEqual({ voci: [], finale: null }));
});

describe('le ore', () => {
  it('dopo mezzanotte si resta nella stessa sera', () => {
    expect(minuti('20:30')).toBe(1230);
    expect(minuti('00:15')).toBe(1455);
  });
  it('il palinsesto va a ore intere, dal primo film alla fine dell\'ultimo', () => {
    expect(arcoOre([{ inizio: 630, durata: 90 }, { inizio: 1380, durata: 98 }])).toEqual({ da: 600, a: 1500 });
  });
  it('il film della sera è quello più vicino alle 20:30, anche se torna due volte', () => {
    const a = film('A'), b = film('B');
    const voci = perFilm([slot(a, 1, '18:00'), slot(b, 1, '20:00'), slot(b, 1, '22:45')]);
    expect(voci[1].shows.length).toBe(2);
    expect(filmDellaSera(voci, ora)?.movie).toBe(b);
    expect(filmDellaSera([], ora)).toBeNull();
  });
});

describe('il mosaico', () => {
  it('per ogni numero di film: tutte posate, dentro il muro, mai una sull\'altra', () => {
    for (let n = 1; n <= 60; n++) for (const colonne of Object.values(COLONNE)) {
      const m = mosaico(Array.from({ length: n }, (_, i) => (i * 7) % 5), colonne);
      const viste = new Set<string>();
      expect(m.caselle.filter(Boolean).length).toBe(n);
      for (const x of m.caselle) for (let a = 0; a < x.lato; a++) for (let b = 0; b < x.lato; b++) {
        expect(x.c + a).toBeLessThanOrEqual(m.colonne);
        const k = `${x.c + a},${x.r + b}`;
        expect(viste.has(k)).toBe(false);
        viste.add(k);
      }
    }
  });
  it('con 29 film il muro è pieno, e i più replicati sono grandi', () => {
    const pesi = Array(29).fill(1); pesi[5] = 7; pesi[28] = 24;
    for (const colonne of Object.values(COLONNE)) {
      const m = mosaico(pesi, colonne);
      expect(m.caselle.reduce((s, x) => s + x.lato ** 2, 0) % m.colonne).toBe(0);
      expect([m.caselle[5].lato, m.caselle[28].lato]).toEqual([2, 2]);
    }
  });
});
