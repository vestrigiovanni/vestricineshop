import { describe, expect, it } from 'vitest';
import { angoli, creaPendenza } from './pendenza';

describe('gli angoli dello schermo', () => {
  it('di lato: positivo quando scende il lato destro', () => {
    expect(angoli(0, 20).x).toBeCloseTo(20);
    expect(angoli(45, -20).x).toBeLessThan(-10);
  });
  it('in piedi: cresce alzando il telefono', () => {
    expect(angoli(30, 0).y).toBeCloseTo(30);
    expect(angoli(80, 0).y).toBeCloseTo(80);
  });
  it('col telefono dritto non salta, anche se beta e gamma saltano', () => {
    // La stessa posizione quasi verticale, prima e dopo il salto dei sensori.
    const a = angoli(89, 2), b = angoli(91, -2);
    expect(Math.abs(a.x - b.x)).toBeLessThan(1);
    expect(Math.abs(a.y - b.y)).toBeLessThan(3);
  });
  it('in orizzontale di lato resta di lato', () => {
    // Girato di 90° a sinistra: la destra dello schermo è il basso del telefono.
    expect(angoli(-20, 0, 90).x).toBeCloseTo(-20);
    expect(angoli(20, 0, 90).x).toBeCloseTo(20);
    expect(angoli(-20, 0, 270).x).toBeCloseTo(20);
  });
});

describe('il verso della luce', () => {
  it('parte dal centro comunque si tenga il telefono, e non esce da -1 e 1', () => {
    const p = creaPendenza();
    expect(p({ x: 12, y: 50 }, 0)).toEqual({ x: 0, y: 0 });
    expect(p({ x: 60, y: -10 }, 16)).toEqual({ x: 1, y: -1 });
  });
  it('se si resta inclinati, piano torna al centro', () => {
    const p = creaPendenza();
    p({ x: 0, y: 40 }, 0);
    expect(p({ x: 10, y: 40 }, 16).x).toBeGreaterThan(0.5);
    let ultimo = 1;
    for (let t = 32; t < 20000; t += 16) ultimo = p({ x: 10, y: 40 }, t).x;
    expect(ultimo).toBeLessThan(0.05);
  });
});
