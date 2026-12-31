import { describe, expect, it } from 'vitest';
import anno from './anno.json';
import {
  CHIUDE, DURATA, FINE, INIZIO, MEZZANOTTE, MOMENTI, RINTOCCHI, SPARISCE, TAPPE,
  fase, filmDelGiorno, giornoSotto, leggiGiorno, lungoLaNotte, manca, mancaDetto, mezzanotte, minuto, nomeGiorno, oraDiProva, oraPer, posto,
} from './notte';

const alle = (t: string, g = '2026-12-31') => Date.parse(`${g}T${t}+01:00`);

describe('la notte di Capodanno', () => {
  it('i conti dei minuti tornano', () => {
    expect((FINE - INIZIO) / 60_000).toBe(DURATA);
    expect((MEZZANOTTE - INIZIO) / 60_000).toBe(130);
    expect((FINE - MEZZANOTTE) / 60_000).toBe(29);
    expect((alle('00:00', '2027-01-14') - alle('00:00')) / 86400_000).toBe(14);
  });

  it('cambia fase da sola, e all’una non c’è più', () => {
    expect(fase(alle('15:00:00'))).toBe('prima');
    expect(fase(INIZIO)).toBe('film');
    expect(fase(MEZZANOTTE - 1)).toBe('film');
    expect(fase(MEZZANOTTE)).toBe('nuovo');
    expect(fase(FINE)).toBe('dopo');
    expect(fase(SPARISCE - 1)).toBe('dopo');
    expect(fase(SPARISCE)).toBe('sparita');
    expect(new Date(CHIUDE).toISOString()).toBe('2026-12-31T20:48:00.000Z');
  });

  it('a mezzanotte scende la palla, poi dodici rintocchi, poi gli auguri', () => {
    expect(mezzanotte(alle('23:59:20'))).toBeNull();
    expect(mezzanotte(alle('23:59:25'))).toEqual({ scena: 'discesa', quanto: 0 });
    expect(mezzanotte(MEZZANOTTE)).toEqual({ scena: 'rintocco', n: 1 });
    expect(mezzanotte(MEZZANOTTE + 35_999)).toEqual({ scena: 'rintocco', n: 12 });
    expect(mezzanotte(MEZZANOTTE + 36_000)).toEqual({ scena: 'auguri' });
    expect(mezzanotte(MEZZANOTTE + 45_000)).toBeNull();
    expect(RINTOCCHI).toHaveLength(12);
    expect(RINTOCCHI[11].n).toBe('0');
  });

  it('il conto alla rovescia', () => {
    expect(manca(alle('15:04:48'), SPARISCE)).toBe('9:55:12');
    expect(manca(SPARISCE + 5000, SPARISCE)).toBe('0:00:00');
    expect(mancaDetto(alle('15:00'), SPARISCE)).toBe('10 ore');
    expect(mancaDetto(alle('23:59', '2026-12-31'), SPARISCE)).toBe('1 ora e 1 minuto');
    expect(mancaDetto(SPARISCE - 20_000, SPARISCE)).toBe('20 secondi');
    expect(minuto(INIZIO)).toBe(1);
    expect(minuto(MEZZANOTTE)).toBe(131);
    expect(minuto(FINE)).toBeNull();
  });

  it('l’ora di prova vale per stanotte', () => {
    expect(oraDiProva('23:59:20')).toBe(alle('23:59:20'));
    expect(oraDiProva('00:10')).toBe(alle('00:10:00', '2027-01-01'));
    expect(oraDiProva('1:00')).toBe(SPARISCE);
    expect(oraDiProva('25:00')).toBeNull();
    expect(oraDiProva(undefined)).toBeNull();
  });

  it('la palla segue le tappe della notte', () => {
    expect(TAPPE.map(t => t.quando)).toEqual([...TAPPE.map(t => t.quando)].sort((a, b) => a - b));
    expect(lungoLaNotte(alle('09:00'))).toBe(0);
    expect(lungoLaNotte(INIZIO)).toBe(2);
    expect(lungoLaNotte(alle('22:55'))).toBeCloseTo(2.5);
    expect(lungoLaNotte(alle('20:00', '2027-01-01'))).toBe(TAPPE.length - 1);
  });
});

describe('il 2026 del cinema', () => {
  it('i numeri scritti nella pagina sono quelli del calendario', () => {
    const quante = anno.giorni.map(g => (g ? g.split(' ').length : 0));
    expect(anno.giorni).toHaveLength(365);
    expect(quante.reduce((a, b) => a + b)).toBe(1879);
    expect(anno.titoli).toHaveLength(519);
    expect(leggiGiorno(anno.giorni[364], anno.titoli).at(-1)).toEqual({ ora: '21:50', film: 'La bola negra' });
    expect(leggiGiorno(anno.giorni[364], anno.titoli)[0]).toEqual({ ora: '10:00', film: 'Under the Skin' });
    expect(filmDelGiorno(anno.giorni[0], anno.titoli)[0]).toBe('Estranei');
    expect(filmDelGiorno('', anno.titoli)).toEqual([]);
  });

  it('un punto per giorno, il 31 dicembre in cima', () => {
    expect(nomeGiorno(0)).toBe('giovedì 1° gennaio');
    expect(nomeGiorno(364)).toBe('giovedì 31 dicembre');
    expect(nomeGiorno(20)).toBe('mercoledì 21 gennaio');
    const p = posto(364);
    expect(p.x).toBeCloseTo(0);
    expect(p.y).toBeCloseTo(-1);
    expect(giornoSotto(0, -1)).toBe(364);
    expect(giornoSotto(posto(100).x, posto(100).y)).toBe(100);
    expect(giornoSotto(2, 0)).toBe(-1);
  });
});

describe('chi può vederla', () => {
  const ieri = alle('23:59:20'), marzo = Date.parse('2027-03-14T18:00:00+01:00'), stasera = alle('18:00');

  it('un visitatore vede solo l’ora vera, qualunque cosa scriva nell’indirizzo', () => {
    expect(oraPer('23:59:20', false, stasera)).toEqual({ prova: null, server: stasera, ricordo: false });
    expect(oraPer('23:59:20', false, SPARISCE)).toEqual({ prova: null, server: SPARISCE, ricordo: false });
    expect(fase(oraPer('23:59:20', false, marzo).server)).toBe('sparita');
    expect(fase(oraPer(undefined, false, marzo).server)).toBe('sparita');
  });

  it('dal gestionale si rivede a ogni ora di quella notte, anche dopo mesi', () => {
    expect(oraPer('23:59:20', true, marzo)).toEqual({ prova: ieri, server: ieri, ricordo: true });
    // Prima che scompaia è un’anteprima: si prenota ancora.
    expect(oraPer('23:59:20', true, stasera)).toEqual({ prova: ieri, server: ieri, ricordo: false });
    // Senza un’ora nell’indirizzo anche Giovanni vede quello che vedono tutti.
    expect(fase(oraPer(undefined, true, marzo).server)).toBe('sparita');
    expect(fase(oraPer('boh', true, marzo).server)).toBe('sparita');
  });

  it('i momenti da rivedere coprono tutta la notte', () => {
    expect(MOMENTI.map(m => fase(oraDiProva(m.ora)!))).toEqual(['prima', 'film', 'film', 'nuovo', 'dopo']);
    // Mezzanotte si apre con la palla ancora in alto, e la scomparsa quando manca pochissimo.
    expect(MEZZANOTTE - oraDiProva(MOMENTI[2].ora)!).toBeLessThan(60_000);
    expect(SPARISCE - oraDiProva(MOMENTI[4].ora)!).toBeLessThan(60_000);
  });
});
