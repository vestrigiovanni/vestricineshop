import { describe, expect, it } from 'vitest';
import { coloriDi, luminanza, scegliPareti, toniDi, type Volto } from './parete';

const volti = (n: number): Volto[] => Array.from({ length: n }, (_, i) => ({ nome: `N${i}`, ruolo: '', foto: `/${i}.jpg` }));
const vinto = (premio: string, type = 'cannes') => [{ type, details: `Vincitore: ${premio}`, year: 2020 }];
const slot = (id: number, giorno: number, extra: object = {}) => {
  const show = { id: id * 10, date: `2026-12-${giorno}T10:00:00.000Z` };
  return { show, movie: { id, title: `F${id}`, backdrop_path: '/b.jpg', poster_path: '/p.jpg', logo_path: '/l.png', tagline: 'Un motto', trailerKey: 'abc', awards: vinto('Miglior attore'), extraBackdrops: ['/1', '/2', '/3', '/4'], subevents: [show], ...extra } };
};
const scelti = (xs: ReturnType<typeof slot>[], v: Record<number, Volto[]>, n?: number) => scegliPareti(xs as never, v, n).map((x: { movie: { id: number } }) => x.movie.id);

describe('scegliPareti', () => {
  it('prende chi ha tutto e il premio più importante, e li rimette in ordine di data', () => {
    const xs = [slot(1, 20), slot(2, 21, { tagline: '' }), slot(3, 22, { awards: vinto("Palma d'oro") }), slot(4, 23)];
    const v = { 1: volti(6), 2: volti(6), 3: volti(6), 4: volti(6) };
    expect(scelti(xs, v, 1)).toEqual([3]);
    expect(scelti(xs, v, 3)).toEqual([1, 3, 4]);
    expect(scelti(xs, v)).toEqual([1, 2, 3, 4]);
  });
  it('lascia fuori chi avrebbe dei buchi: poche foto, pochi volti, niente fondale', () => {
    const xs = [slot(1, 20, { extraBackdrops: ['/1'] }), slot(2, 21), slot(3, 22, { backdrop_path: null }), slot(4, 23)];
    expect(scelti(xs, { 1: volti(6), 2: volti(3), 3: volti(6), 4: volti(4) })).toEqual([4]);
    expect(scelti(xs, {})).toEqual([]);
  });
});

describe('i colori della parete', () => {
  const tinta = (r: number, g: number, b: number) => ({ rgba: Array.from({ length: 48 * 48 }, () => [r, g, b, 255]).flat(), peso: 1 });
  it('trova il tono del film, e di un film grigio non inventa niente', () => {
    expect(toniDi([tinta(200, 30, 40)])[0][0]).toBeGreaterThan(350);
    expect(toniDi([tinta(120, 120, 120)])).toEqual([]);
  });
  it('sul colore della parete il bianco si legge sempre', () => {
    for (let h = 0; h < 360; h += 15) {
      const { uno, campo } = coloriDi([[h, 0.9]]);
      for (const c of [uno, campo]) {
        const [, s, l] = c.match(/[\d.]+/g)!.map(Number);
        expect(1.05 / (luminanza(h, s / 100, l / 100) + 0.05)).toBeGreaterThan(5.2);
      }
    }
  });
  it('non fa una parete marrone se il film ha un altro colore', () => {
    expect(coloriDi([[40, 0.9], [210, 0.5]]).uno).toContain('hsl(210');
    expect(coloriDi([[40, 0.9]]).uno).toContain('hsl(40');
  });
});
