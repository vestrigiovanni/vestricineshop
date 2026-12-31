import { describe, expect, it } from 'vitest';
import { CAPODANNO, daVecchioLink, idDaSlug, idSpettacolo, linkFilm, slugFilm, titoloInLink } from './linkFilm';

describe('gli indirizzi dei film', () => {
  it('il titolo diventa leggibile, senza accenti né segni', () => {
    expect(titoloInLink('La cronologia dell’acqua')).toBe('la-cronologia-dell-acqua');
    expect(titoloInLink('Testa o croce?')).toBe('testa-o-croce');
    expect(titoloInLink('Perché no — Città')).toBe('perche-no-citta');
    expect(titoloInLink('砂の女')).toBe('');
  });

  it('il film e la sua proiezione', () => {
    const film = { id: 1585239, title: 'Club Kid' };
    expect(linkFilm(film)).toBe('/film/club-kid-1585239');
    expect(linkFilm(film, 5322839)).toBe('/film/club-kid-1585239/5322839');
    expect(slugFilm({ id: 16672, title: '砂の女' })).toBe('16672');
  });

  it('la notte di Capodanno porta alla sua pagina fino all’una, poi il link torna normale', () => {
    const film = { id: 1422041, title: 'La bola negra' };
    expect(linkFilm(film, CAPODANNO.spettacolo, CAPODANNO.sparisce - 1)).toBe('/capodanno');
    expect(linkFilm(film, CAPODANNO.spettacolo, CAPODANNO.sparisce)).toBe('/film/la-bola-negra-1422041/5328086');
    expect(linkFilm(film, 5306483, CAPODANNO.sparisce - 1)).toBe('/film/la-bola-negra-1422041/5306483');
    expect(linkFilm(film, null, CAPODANNO.sparisce - 1)).toBe('/film/la-bola-negra-1422041');
  });

  it('dall’indirizzo torna il numero del film, anche se il titolo ha numeri o è cambiato', () => {
    expect(idDaSlug('blade-runner-2049-335984')).toBe(335984);
    expect(idDaSlug('titolo-di-prima-335984')).toBe(335984);
    expect(idDaSlug('334')).toBe(334);
    expect(idDaSlug('magnolia')).toBeNull();
    expect(idDaSlug('magnolia-0')).toBeNull();
    expect(idDaSlug('')).toBeNull();
  });

  it('ogni slug scritto da noi si rilegge', () => {
    for (const film of [{ id: 335984, title: 'Blade Runner 2049' }, { id: 7, title: '1984' }, { id: 12, title: 'x'.repeat(90) }]) {
      expect(idDaSlug(slugFilm(film))).toBe(film.id);
    }
  });

  it('i vecchi link portano alla pagina nuova', () => {
    expect(daVecchioLink('334')).toBe('/film/334');
    expect(daVecchioLink('334', '1')).toBe('/film/334/1');
    expect(daVecchioLink(['334', '5'], 'abc')).toBe('/film/334');
    expect(daVecchioLink('anora')).toBeNull();
    expect(daVecchioLink(undefined, '1')).toBeNull();
    expect(idSpettacolo('12x')).toBeNull();
  });
});
