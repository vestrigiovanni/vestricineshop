import { afterEach, describe, expect, it, vi } from 'vitest';
vi.mock('next/cache', () => ({ unstable_cache: (f: unknown) => f }));
import { esitoEmbed, withTrailerVisibili } from './trailerVisibile';

const pagina = (stato: string) => `x\\"previewPlayabilityStatus\\":{\\"status\\":\\"${stato}\\",\\"reason\\"`;
afterEach(() => vi.unstubAllGlobals());

describe('esitoEmbed', () => {
  it('riconosce chi parte, chi è bloccato e chi non si sa', () => {
    expect(esitoEmbed(pagina('OK'))).toBe(true);
    expect(esitoEmbed(pagina('UNPLAYABLE'))).toBe(false);
    expect(esitoEmbed(pagina('ERROR'))).toBe(false);
    expect(esitoEmbed(pagina('LOGIN_REQUIRED'))).toBeNull();
    expect(esitoEmbed('<html></html>')).toBeNull();
  });
});

describe('withTrailerVisibili', () => {
  const rispondi = (stati: Record<string, string>) => vi.stubGlobal('fetch', async (url: string) => {
    const stato = stati[url.split('/').pop()!];
    if (!stato) throw new Error('rete');
    return new Response(pagina(stato));
  });
  it('passa al trailer dopo se il primo è bloccato', async () => {
    rispondi({ a: 'UNPLAYABLE', b: 'OK' });
    expect(await withTrailerVisibili([{ trailerKey: 'a', trailerKeys: ['a', 'b'] }])).toEqual([{ trailerKey: 'b', trailerKeys: ['b'] }]);
  });
  it('resta senza trailer se sono tutti bloccati', async () => {
    rispondi({ a: 'ERROR' });
    expect(await withTrailerVisibili([{ trailerKey: 'a', trailerKeys: [] }])).toEqual([{ trailerKey: null, trailerKeys: [] }]);
  });
  it('se YouTube non risponde il trailer resta', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    rispondi({});
    expect(await withTrailerVisibili([{ trailerKey: 'a' }])).toEqual([{ trailerKey: 'a' }]);
  });
});
