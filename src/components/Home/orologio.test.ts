import { describe, expect, it } from 'vitest';
import { leggiOrologio, minutiDi, scrivi } from './orologio';
import { premioItaliano } from './premiItaliani';

describe("l'orologio di Oggi", () => {
  const centri = [500, 1500, 2500], minuti = minutiDi(['18:30', '21:00', '22:30']);

  it("al centro di ogni film segna la sua ora, e fuori dall'atto la prima o l'ultima", () => {
    expect(centri.map(c => leggiOrologio(c, centri, minuti))).toEqual([
      { ora: '18:30', film: 0 }, { ora: '21:00', film: 1 }, { ora: '22:30', film: 2 },
    ]);
    expect(leggiOrologio(-900, centri, minuti).ora).toBe('18:30');
    expect(leggiOrologio(9000, centri, minuti)).toEqual({ ora: '22:30', film: 2 });
  });

  it('fra due film corre in avanti, senza tornare indietro', () => {
    let prima = 0;
    for (let y = 500; y <= 2500; y += 10) {
      const [h, m] = leggiOrologio(y, centri, minuti).ora.split(':').map(Number);
      expect(h * 60 + m).toBeGreaterThanOrEqual(prima);
      prima = h * 60 + m;
    }
  });

  it('senza movimento salta da un orario all\'altro', () => {
    const viste = new Set<string>();
    for (let y = 0; y <= 3000; y += 10) viste.add(leggiOrologio(y, centri, minuti, false).ora);
    expect([...viste]).toEqual(['18:30', '21:00', '22:30']);
  });

  it('passa la mezzanotte, e con un film solo sta fermo', () => {
    expect(minutiDi(['22:30', '10:00'])).toEqual([1350, 2040]);
    expect(scrivi(1440 + 5)).toBe('00:05');
    expect(leggiOrologio(700, [500], minutiDi(['21:00']))).toEqual({ ora: '21:00', film: 0 });
  });
});

describe('i premi in italiano', () => {
  it('traduce quelli sicuri, anche con la nota fra parentesi', () => {
    expect(premioItaliano('Silver Lion for Directing')).toBe("Leone d'argento per la regia");
    expect(premioItaliano('Best Director (Migliore Regia)')).toBe('Miglior regia');
  });
  it('lascia com\'è chi non conosce, e i nomi propri', () => {
    for (const p of ["Palma d'oro", 'Queer Palm', 'Prix de la mise en scène', 'UN Award']) expect(premioItaliano(p)).toBe(p);
  });
});
