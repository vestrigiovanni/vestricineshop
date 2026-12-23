import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/prisma', () => ({ default: {} }));
import { abbina, personaggio } from './paginaFilm';

describe('regia e cast', () => {
  const tmdb = [{ nome: 'Léa Drucker', ruolo: 'Sophie', foto: '/a.jpg' }, { nome: 'Émilie Dequenne', ruolo: 'Nathalie', foto: '' }, { nome: '岸田今日子', ruolo: '', foto: '/b.jpg' }];
  it('i nomi della scheda, i volti di TMDB anche se gli accenti cambiano', () => {
    expect(abbina(['Lea Drucker', 'Sconosciuta'], tmdb, 6)).toEqual([{ nome: 'Lea Drucker', ruolo: 'Sophie', foto: '/a.jpg' }, { nome: 'Sconosciuta', ruolo: '', foto: '' }]);
  });
  it('senza nomi nella scheda, i primi di TMDB che si leggono', () => {
    expect(abbina([''], tmdb, 6).map(p => p.nome)).toEqual(['Léa Drucker', 'Émilie Dequenne']);
  });
  it('il personaggio senza le note', () => {
    expect(personaggio('Prue McKeel (voice)')).toBe('Prue McKeel');
    expect(personaggio('Self - Director')).toBe('');
    expect(personaggio('Bill / Doctor')).toBe('Bill');
    expect(personaggio(undefined)).toBe('');
  });
});
