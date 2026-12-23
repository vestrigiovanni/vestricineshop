import { describe, expect, it } from 'vitest';
import { frasi, tramaBreve } from './trama';

describe('la trama striminzita', () => {
  it('tiene frasi intere finché ci stanno', () => {
    const t = 'Un ragazzo parte. Incontra una donna misteriosa. ' + 'Poi succede molto altro '.repeat(12).trim() + '.';
    expect(tramaBreve(t)).toBe('Un ragazzo parte. Incontra una donna misteriosa.');
  });
  it('le iniziali e le abbreviazioni non chiudono una frase', () => {
    expect(frasi('Nel 1963 J. F. Kennedy arriva a Dallas. Il Dr. House lo aspetta a St. Louis. Fine.')).toEqual([
      'Nel 1963 J. F. Kennedy arriva a Dallas.', 'Il Dr. House lo aspetta a St. Louis.', 'Fine.',
    ]);
  });
  it('domande, puntini e virgolette', () => {
    expect(frasi('Chi è stato? Nessuno lo sa… Forse «lei». Forse no!')).toEqual(['Chi è stato?', 'Nessuno lo sa…', 'Forse «lei».', 'Forse no!']);
  });
  it('una frase sola troppo lunga si ferma a una virgola o a una parola intera', () => {
    const lunga = tramaBreve(`Una lunga storia ${'che continua ancora, '.repeat(30)}e finisce.`);
    expect(lunga.length).toBeLessThanOrEqual(231);
    expect(lunga.endsWith('ancora…')).toBe(true);
  });
  it('se non c’è trama non c’è niente', () => {
    expect(tramaBreve('')).toBe('');
    expect(tramaBreve(null)).toBe('');
    expect(tramaBreve('Un solo periodo senza punto')).toBe('Un solo periodo senza punto');
  });
});
