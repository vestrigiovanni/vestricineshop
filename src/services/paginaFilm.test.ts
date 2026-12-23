import { describe, expect, it, vi } from 'vitest';
vi.mock('@/lib/prisma', () => ({ default: {} }));
import { nomi } from './paginaFilm';

describe('regia e cast', () => {
  const tmdb = ['Léa Drucker', '岸田今日子', 'Émilie Dequenne'];
  it('i nomi della scheda', () => {
    expect(nomi([' Lea Drucker', 'Sconosciuta', 'Terza'], tmdb, 2)).toEqual(['Lea Drucker', 'Sconosciuta']);
  });
  it('senza nomi nella scheda, i primi di TMDB che si leggono', () => {
    expect(nomi([''], tmdb, 6)).toEqual(['Léa Drucker', 'Émilie Dequenne']);
  });
});
