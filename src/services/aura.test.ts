import { describe, expect, it } from 'vitest';
import { accendi, auraDi, forzaAura, misuraLogo, quantoColore } from './aura';
import { candidatiAColori, logoGiusto, piuColorato, scegliLogo } from './logoFilm';

const logo = (r: number, g: number, b: number, w = 40, h = 12) => {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) d.set([r, g, b, 255], i * 4);
  return d;
};

describe('il logo sul nero', () => {
  it('nero diventa bianco, bianco resta bianco', () => {
    const nero = logo(8, 8, 8), m = misuraLogo(nero);
    expect(m.tono).toBe('spento');
    accendi(nero, m);
    expect([...nero.slice(0, 4)]).toEqual([245, 245, 247, 255]);
    expect(misuraLogo(logo(250, 250, 250)).tono).toBe('chiaro');
  });
  it('un colore cupo sale di luce ma resta quel colore', () => {
    const rosso = logo(90, 8, 10), m = misuraLogo(rosso);
    expect(m.tono).toBe('cupo');
    accendi(rosso, m);
    expect(rosso[0]).toBeGreaterThan(150);
    expect(rosso[0]).toBeGreaterThan(rosso[1] * 3);
  });
});

describe('l’aura', () => {
  it('ha il colore del logo, è forte dietro e zero ai bordi', () => {
    const rosa = logo(226, 62, 150);
    const a = auraDi(rosa, 40, 12, forzaAura(misuraLogo(rosa)));
    const p = (x: number, y: number) => [...a.rgba.slice((y * a.w + x) * 4, (y * a.w + x) * 4 + 4)];
    const [r, g, b, op] = p(a.w >> 1, a.h >> 1);
    expect(r).toBeGreaterThan(b); expect(b).toBeGreaterThan(g); expect(op).toBeGreaterThan(150);
    for (let x = 0; x < a.w; x++) { expect(p(x, 0)[3]).toBeLessThan(4); expect(p(x, a.h - 1)[3]).toBeLessThan(4); }
    for (let y = 0; y < a.h; y++) { expect(p(0, y)[3]).toBeLessThan(4); expect(p(a.w - 1, y)[3]).toBeLessThan(4); }
  });
  it('dietro un logo bianco è più piano', () => {
    expect(forzaAura(misuraLogo(logo(255, 255, 255)))).toBeLessThan(forzaAura(misuraLogo(logo(226, 62, 150))));
  });
});

describe('i loghi a colori', () => {
  /** Lettere bianche con l'ultimo quarto rosso. */
  const misto = () => { const d = logo(250, 250, 250); for (let i = 0; i < 480; i++) if (i % 40 >= 30) d.set([230, 40, 30, 255], i * 4); return d; };
  it('misura quanta parte è colorata', () => {
    expect(quantoColore(logo(250, 250, 250))).toBe(0);
    expect(quantoColore(logo(255, 244, 214))).toBe(0);
    expect(quantoColore(misto())).toBeCloseTo(0.25);
    expect(quantoColore(new Uint8ClampedArray(16))).toBe(0);
  });
  it('un logo bianco con un pezzo rosso ha l’alone tutto rosso, uno bianco resta bianco', () => {
    const colore = (d: Uint8ClampedArray) => { const m = misuraLogo(d), a = auraDi(d, 40, 12, forzaAura(m), m.tinta), i = ((a.h >> 1) * a.w + (a.w >> 1) - 12) * 4; return [...a.rgba.slice(i, i + 3)]; };
    const [r, g, b] = colore(misto());
    expect(r).toBeGreaterThan(g + 60); expect(r).toBeGreaterThan(b + 60);
    const bianco = colore(logo(250, 250, 250));
    expect(Math.max(...bianco) - Math.min(...bianco)).toBeLessThan(4);
  });
  it('cerca in italiano e in lingua originale; in inglese solo se il titolo è lo stesso', () => {
    const loghi = [{ iso_639_1: 'en', file_path: '/en' }, { iso_639_1: 'fr', file_path: '/fr' }, { iso_639_1: 'it', file_path: '/it' }, { iso_639_1: null, file_path: '/x' }];
    expect(candidatiAColori(loghi, 'fr', { inglese: 'Hate', originale: 'La Haine', italiano: "L'odio" })).toEqual(['/fr', '/it']);
    expect(candidatiAColori(loghi, 'fr', { inglese: 'La Gradiva', originale: 'La Gradiva', italiano: 'La Gradiva' })).toEqual(['/en', '/fr', '/it']);
  });
  it('prende il primo colorato davvero, poi quello con un dettaglio, se no resta quello', () => {
    expect(piuColorato('/ora', [{ path: '/a', colore: 0.13 }, { path: '/b', colore: 0.6 }, { path: '/c', colore: 1 }])).toBe('/b');
    expect(piuColorato('/ora', [{ path: '/a', colore: 0 }, { path: '/b', colore: 0.18 }])).toBe('/b');
    expect(piuColorato('/ora', [{ path: '/a', colore: 0.02 }])).toBe('/ora');
  });
});

describe('quale logo', () => {
  const l = (iso_639_1: string | null, file_path: string) => ({ iso_639_1, file_path });
  it('italiano, poi lingua originale, poi inglese, mai un’altra', () => {
    expect(scegliLogo([l('en', '/en.png'), l('fr', '/fr.png'), l('it', '/it.png')], 'fr')).toBe('/it.png');
    expect(scegliLogo([l('en', '/en.png'), l('fr', '/fr.png')], 'fr')).toBe('/fr.png');
    expect(scegliLogo([l('ru', '/ru.png'), l('en', '/en.png')], 'fr')).toBe('/en.png');
    expect(scegliLogo([l('ru', '/ru.png'), l(null, '/x.png')], 'fr')).toBe('');
  });
  it('cambia un logo inglese scelto nel gestionale solo se ce n’è uno italiano o originale', () => {
    expect(logoGiusto('/en.png', [l('en', '/en.png'), l('es', '/es.png')], 'es')).toBe('/es.png');
    expect(logoGiusto('/en.png', [l('en', '/en.png'), l('pt', '/pt.png')], 'ja')).toBe('/en.png');
    expect(logoGiusto('/it.png', [l('it', '/it.png'), l('es', '/es.png')], 'es')).toBe('/it.png');
    expect(logoGiusto('/mio.png', [l('es', '/es.png')], 'es')).toBe('/mio.png');
    expect(logoGiusto('', [l('es', '/es.png')], 'es')).toBe('/es.png');
  });
});
