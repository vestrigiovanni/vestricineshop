import { describe, expect, it } from 'vitest';
import type { Film, Show } from '../Home/metadati';
import { eta, formato, inBreve, nomeSala, parlato, perGiorno, periodoInSala, postiLiberi, scegliSpettacolo, sottotitoli } from './dati';

const now = new Date('2026-12-23T13:00:00Z');
const show = (id: number, date: string, x: Partial<Show> = {}): Show => ({
  id, date, isSoldOut: false, language: 'INGLESE', subtitles: 'ITA', roomName: '24 SALA AGOSTINO FOSSATI', specs: [], availableSeats: 4, totalSeats: 4, ...x,
} as Show);

describe('le specifiche di una proiezione', () => {
  it('lingue scritte in modi diversi si leggono uguali', () => {
    expect(parlato(show(1, ''))).toBe('Inglese');
    expect(parlato(show(1, '', { language: 'Lingua originale' }))).toBe('Versione originale');
    expect(parlato(show(1, '', { language: 'ucraino' }))).toBe('Ucraino');
    expect(sottotitoli(show(1, ''))).toBe('Sottotitoli in italiano');
    expect(sottotitoli(show(1, '', { subtitles: 'Nessuno' }))).toBe('Senza sottotitoli');
    expect(sottotitoli(show(1, '', { subtitles: '' }))).toBe('');
  });
  it('la sala senza il numero interno', () => {
    expect(nomeSala(show(1, ''))).toBe('Sala Agostino Fossati');
    expect(nomeSala(show(1, '', { roomName: 'CA GRANDA' }))).toBe('Sala Ca Granda');
    expect(nomeSala(show(1, '', { roomName: 'Sala' }))).toBe('');
  });
  it('il formato, coi bollini e la riga libera', () => {
    expect(formato(show(1, '', { specs: ['4K', 'IMAX'], specsNote: 'copia restaurata', format: 'Versione Originale' })).map(f => f.nome)).toEqual(['4K', 'Versione IMAX', 'copia restaurata']);
    expect(formato(show(1, ''))).toEqual([]);
  });
  it('tutto su una riga, senza separatori orfani', () => {
    expect(inBreve(show(1, '', { specs: ['4K'] }))).toBe('Sala Agostino Fossati · Inglese, sottotitoli in italiano · 4K');
    expect(inBreve(show(1, '', { language: '', subtitles: '', roomName: '' }))).toBe('');
  });
});

describe('l’età', () => {
  const f = (rating?: string) => ({ rating } as Film);
  it('la frase giusta per ogni bollino', () => {
    expect(eta(f('T'))).toEqual({ sigla: 'T', frase: 'Per tutti', limite: false });
    expect(eta(f('6+')).frase).toBe('Non adatto ai minori di 6 anni');
    expect(eta(f('VM14'))).toEqual({ sigla: '14+', frase: 'Vietato ai minori di 14 anni', limite: true });
    expect(eta(f('18+')).frase).toBe('Vietato ai minori di 18 anni');
    expect(eta(f(undefined)).sigla).toBe('T');
  });
});

describe('i posti', () => {
  it('quanti ne restano', () => {
    expect(postiLiberi(show(1, ''))).toMatchObject({ frase: '4 posti liberi', stato: 'liberi' });
    expect(postiLiberi(show(1, '', { availableSeats: 1 }))).toMatchObject({ frase: 'Ultimo posto', stato: 'ultimi' });
    expect(postiLiberi(show(1, '', { availableSeats: 20, totalSeats: 100 })).frase).toBe('Ultimi 20 posti');
    expect(postiLiberi(show(1, '', { availableSeats: 0 })).stato).toBe('esaurito');
    expect(postiLiberi(show(1, '', { isSoldOut: true })).liberi).toBe(0);
    expect(postiLiberi(show(1, '', { availableSeats: null, totalSeats: null })).frase).toBe('Posti disponibili');
  });
});

describe('i giorni', () => {
  it('raggruppa sul giorno di sala, in ordine', () => {
    const g = perGiorno([show(3, '2026-12-27T20:00:00Z'), show(1, '2026-12-23T20:00:00Z'), show(2, '2026-12-24T23:30:00Z'), show(4, '2026-12-27T15:00:00Z')], now);
    expect(g.map(x => [x.nome, x.data, x.spettacoli.map(s => s.id)])).toEqual([
      ['Oggi', '23 dicembre', [1]], ['Venerdì', '25 dicembre', [2]], ['Domenica', '27 dicembre', [4, 3]],
    ]);
    expect(g[2].breve).toEqual({ settimana: 'dom', numero: '27', mese: 'dic' });
  });
  it('il periodo per l’anteprima', () => {
    expect(periodoInSala([show(1, '2026-12-24T20:00:00Z'), show(2, '2026-12-30T20:00:00Z')])).toBe('In sala dal 24 al 30 dicembre');
    expect(periodoInSala([show(1, '2026-12-28T20:00:00Z'), show(2, '2027-01-08T20:00:00Z')])).toBe("In sala dal 28 dicembre all'8 gennaio");
    expect(periodoInSala([show(1, '2027-01-08T20:00:00Z')])).toBe("In sala l'8 gennaio");
    expect(periodoInSala([])).toBe('');
  });
});

describe('quale proiezione è scelta', () => {
  const a = show(1, '2026-12-24T20:00:00Z', { isSoldOut: true }), b = show(2, '2026-12-25T20:00:00Z'), c = show(3, '2026-12-26T20:00:00Z');
  it('quella del link', () => expect(scegliSpettacolo([a, b, c], 3, now)).toEqual({ scelto: c, avviso: '' }));
  it('senza link, la prossima coi posti', () => expect(scegliSpettacolo([c, a, b], null, now).scelto).toBe(b));
  it('un link vecchio lo dice e propone la prossima', () => {
    const r = scegliSpettacolo([a, b], 99, now);
    expect(r.scelto).toBe(b);
    expect(r.avviso).toContain('non è più in programma');
  });
  it('una proiezione esaurita resta scelta, e si dice', () => {
    expect(scegliSpettacolo([a, b], 1, now)).toEqual({ scelto: a, avviso: 'Domani alle 21:00 i posti sono finiti. Ci sono altre proiezioni.' });
  });
  it('film senza più proiezioni', () => expect(scegliSpettacolo([], 1, now)).toEqual({ scelto: null, avviso: '' }));
});
