import { describe, expect, it } from 'vitest';
import { quantiQuadri, rinnova } from './Quadri';

describe('il mosaico dei fotogrammi', () => {
  it('sette quadri, quattro se sono pochi, se no quello intero', () => {
    expect([14, 7, 6, 4, 3, 0].map(quantiQuadri)).toEqual([7, 7, 4, 4, 0, 0]);
  });
  it('cambia un quadro per volta, e lo stesso fotogramma non c’è mai due volte', () => {
    let celle = [0, 1, 2, 3, 4, 5, 6];
    const visti = new Set(celle);
    for (let g = 0; g < 60; g++) {
      const dopo = rinnova(celle, 11, g);
      expect(dopo.filter((f, i) => f !== celle[i])).toHaveLength(1);
      expect(new Set(dopo).size).toBe(7);
      dopo.forEach(f => visti.add(f));
      celle = dopo;
    }
    expect(visti.size).toBe(11);
  });
  it('senza fotogrammi di riserva resta fermo', () => {
    expect(rinnova([0, 1, 2, 3], 4, 5)).toEqual([0, 1, 2, 3]);
  });
});
