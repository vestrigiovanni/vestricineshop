import { describe, expect, it } from 'vitest';
import { Pellicola, SCRITTE } from './pellicola';

const parte = (ora = 1000) => { const p = new Pellicola(); p.senti({ playerState: 1, currentTime: 15.1, duration: 120 }, ora); return p; };

describe('Pellicola: quando il video si può vedere', () => {
  it('resta coperto finché YouTube ci scrive sopra, poi si vede', () => {
    const p = parte();
    expect(p.pulita(1000 + SCRITTE - 1)).toBe(false);
    expect(p.pulita(1000 + SCRITTE)).toBe(true);
  });

  it('una pausa lo copre subito, e da quando riparte si riconta', () => {
    const p = parte();
    p.senti({ playerState: 2 }, 9000);
    expect(p.pulita(9000)).toBe(false);
    p.senti({ playerState: 1, currentTime: 23 }, 9500);
    expect(p.pulita(9500 + SCRITTE - 1)).toBe(false);
    expect(p.pulita(9500 + SCRITTE)).toBe(true);
  });

  it('anche il caricamento a metà lo copre', () => {
    const p = parte();
    p.senti({ playerState: 3 }, 9000);
    expect(p.pulita(20000)).toBe(false);
  });

  it('un salto fa ricontare anche se lo stato non cambia', () => {
    const p = parte();
    p.salta(40, 9000);
    expect(p.pulita(9001)).toBe(false);
    expect(p.pulita(9000 + SCRITTE)).toBe(true);
  });

  it('le notizie senza lo stato non fanno ripartire il conto', () => {
    const p = parte();
    p.senti({ currentTime: 16 }, 2000);
    p.senti({ playerState: 1, currentTime: 17 }, 3000);
    expect(p.pulita(1000 + SCRITTE)).toBe(true);
  });

  it('tornando sulla pagina aspetta di vederlo muoversi', () => {
    const p = parte();
    p.torna(20000);
    expect(p.pulita(20100)).toBe(false);
    p.senti({ currentTime: 35 }, 20400);
    expect(p.pulita(20400)).toBe(true);
  });

  it('un video vietato non si vede mai', () => {
    const p = parte();
    p.senti({ videoData: { errorCode: 'auth' } }, 1100);
    expect(p.vietato).toBe(true);
    expect(p.pulita(60000)).toBe(false);
  });
});
