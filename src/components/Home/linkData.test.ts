import { describe, expect, it } from 'vitest';
import { languageLabel } from './linkData';

describe('languageLabel', () => {
  it('scrive lingua e sottotitoli come nella riga dei dati', () => {
    expect(languageLabel('Lingua originale', 'Italiano', '')).toBe('V.O. · SOTT. ITA');
  });
  it('ignora "Nessuno" e la versione originale', () => {
    expect(languageLabel('Italiano', 'NESSUNO', 'Versione Originale')).toBe('ITALIANO');
  });
  it('mostra una versione speciale', () => {
    expect(languageLabel('', '', '3D')).toBe('3D');
  });
});
