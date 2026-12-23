import { describe, expect, it, vi } from 'vitest';
vi.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f }));
import { bandeNere } from './bandeTrailer';

const quadro = (w: number, h: number, luce: (y: number) => number) => {
  const g = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) g.fill(luce(y), y * w, (y + 1) * w);
  return g;
};

describe('bandeNere', () => {
  it('trova le due bande di un film largo', () => {
    expect(bandeNere(quadro(160, 100, y => (y < 12 || y >= 88 ? 4 : 120)), 160, 100)).toEqual({ sopra: 0.12, lati: 0 });
  });
  it('trova quelle ai lati di un film stretto', () => {
    const g = quadro(160, 100, () => 120);
    for (let y = 0; y < 100; y++) { g.fill(4, y * 160, y * 160 + 16); g.fill(4, y * 160 + 144, y * 160 + 160); }
    expect(bandeNere(g, 160, 100)).toEqual({ sopra: 0, lati: 0.1 });
  });
  it('un cielo scuro sopra non è una banda, se sotto non c’è', () => {
    expect(bandeNere(quadro(160, 100, y => (y < 30 ? 4 : 120)), 160, 100)).toEqual({ sopra: 0, lati: 0 });
  });
  it('non decide su un fotogramma tutto nero', () => {
    expect(bandeNere(quadro(160, 100, () => 3), 160, 100)).toBeNull();
  });
});
