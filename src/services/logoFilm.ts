import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import sharp from 'sharp';
import { NEUTRA, stanzaDa, tintaDa, type Stanza, type Tinta } from '@/components/Home/tinta';
import { accendi, auraDi, forzaAura, misuraLogo, quantoColore, rigaDiLuce, type Misura } from './aura';
import { TMDB_API_KEY, TMDB_BASE_URL } from './tmdb';

/**
 * Il logo della pagina del film: grande, nitido, senza bordi vuoti, acceso se è
 * nato nero, con la sua aura e i colori che ne escono per tutta la pagina. Si
 * prepara sul server e resta in cache: la pagina arriva già colorata.
 */

const TMDB_IMG = 'https://image.tmdb.org/t/p';
/** I file di TMDB: un nome a caso, png o svg. Niente altro passa di qui. */
export const FILE_LOGO = /^[A-Za-z0-9]{10,60}\.(png|svg)$/;
const MESE = 60 * 60 * 24 * 30;

/** Di un logo .svg TMDB dà anche il png, già disegnato: basta chiederlo così. */
const inPng = (path: string) => path.replace(/\.svg$/, '.png');

async function scarica(misura: string, path: string): Promise<Buffer> {
  const res = await fetch(`${TMDB_IMG}/${misura}${inPng(path)}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`TMDB ${misura}${path}: ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

/** I pixel del logo senza il vuoto intorno, larghi al massimo `w`. */
async function pixel(buffer: Buffer, w: number) {
  // `trim` guarda il primo pixel: sui loghi è trasparente. Se il logo tocca i bordi non toglie niente.
  const tagliato = await sharp(buffer).ensureAlpha().trim({ threshold: 6 }).toBuffer().catch(() => buffer);
  const { data, info } = await sharp(tagliato).ensureAlpha().resize({ width: w, height: w, fit: 'inside', withoutEnlargement: true }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}

const webpDa = (data: Uint8Array | Uint8ClampedArray, w: number, h: number, quality: number) =>
  sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width: w, height: h, channels: 4 } })
    .webp({ quality, alphaQuality: 100, effort: 5 }).toBuffer();

/** Il logo pronto da mostrare, largo al massimo `w`: lo serve `/api/film/logo/<file>`. */
export async function logoPronto(file: string, w: number): Promise<Buffer> {
  const { data, w: larga, h: alta } = await pixel(await scarica('original', `/${file}`), w);
  accendi(data, misuraLogo(data));
  return webpDa(data, larga, alta, 92);
}

export interface LuceAura { src: string; fuoriX: number; fuoriY: number }

export interface LogoPagina {
  /** Il file su TMDB: la pagina lo chiede a `/api/film/logo/<file>`. */
  file: string;
  /** Larghezza diviso altezza, senza il vuoto intorno. */
  forma: number;
}

export interface LuceFilm {
  logo: LogoPagina | null;
  aura: LuceAura | null;
  stanza: Stanza;
  /** Il fondale in miniatura, già sfocato e in verticale: riempie il telefono intorno al trailer. */
  sfondo: string;
}

async function luceAura(data: ArrayLike<number>, w: number, h: number, forza: number, tinta?: Tinta): Promise<LuceAura> {
  const a = auraDi(data, w, h, forza, tinta);
  return { src: `data:image/webp;base64,${(await webpDa(a.rgba, a.w, a.h, 86)).toString('base64')}`, fuoriX: a.fuoriX, fuoriY: a.fuoriY };
}

async function misuraFondale(path: string): Promise<{ tinta: Tinta; sfondo: string }> {
  const buffer = await scarica('w300', path);
  const { data } = await sharp(buffer).ensureAlpha().resize({ width: 48 }).raw().toBuffer({ resolveWithObject: true });
  const piccolo = await sharp(buffer).resize(54, 96, { fit: 'cover' }).blur(7).modulate({ brightness: 0.62, saturation: 1.25 }).webp({ quality: 70 }).toBuffer();
  return { tinta: tintaDa(data), sfondo: `data:image/webp;base64,${piccolo.toString('base64')}` };
}

const conCacheLogo = unstable_cache(async (path: string): Promise<{ forma: number; aura: LuceAura; misura: Misura }> => {
  const { data, w, h } = await pixel(await scarica('w500', path), 220);
  const misura = misuraLogo(data);
  accendi(data, misura);
  return { forma: Math.round((w / h) * 1000) / 1000, aura: await luceAura(data, w, h, forzaAura(misura), misura.tinta), misura };
}, ['film-logo-v2'], { revalidate: MESE });

const conCacheFondale = unstable_cache(misuraFondale, ['film-fondale-v1'], { revalidate: MESE });
const conCacheRiga = unstable_cache(async (h: number, c: number) => luceAura(rigaDiLuce({ h, c }), 200, 40, 0.7), ['film-riga-v2'], { revalidate: MESE });

const piano = async <T,>(cosa: string, lavoro: Promise<T>): Promise<T | null> => {
  try { return await lavoro; } catch (err) { console.warn(`[logo] ${cosa}:`, (err as Error).message); return null; }
};

/**
 * Logo, aura e colori di un film. Se TMDB non risponde la pagina va avanti
 * senza: titolo scritto, stanza neutra.
 */
export const luceDi = cache(async (logoPath: string, backdropPath: string): Promise<LuceFilm> => {
  const file = logoPath.replace(/^\//, '');
  const [logo, fondale] = await Promise.all([
    FILE_LOGO.test(file) ? piano('logo', conCacheLogo(`/${file}`)) : null,
    backdropPath ? piano('fondale', conCacheFondale(backdropPath)) : null,
  ]);
  const delFondale = fondale?.tinta ?? NEUTRA;
  // I colori della pagina escono dal logo; se è bianco o grigio, dal fondale del film.
  const tinta = logo && logo.misura.tinta.c > 0.03 ? logo.misura.tinta : delFondale;
  return {
    logo: logo ? { file, forma: logo.forma } : null,
    aura: logo ? logo.aura : await piano('riga', conCacheRiga(delFondale.h, delFondale.c)),
    stanza: { ...stanzaDa(tinta), fondo: '#000000' },
    sfondo: fondale?.sfondo ?? '',
  };
});

// ─── Quale logo ───────────────────────────────────────────────────────────

interface LogoTmdb { file_path: string; iso_639_1: string | null; vote_average?: number }

/** In italiano, poi nella lingua originale del film, poi in inglese. Mai in un'altra lingua. */
export function scegliLogo(loghi: LogoTmdb[], originale?: string | null): string {
  for (const lingua of ['it', originale, 'en']) {
    const suo = lingua && loghi.find(l => l.iso_639_1 === lingua);
    if (suo) return suo.file_path;
  }
  return '';
}

/**
 * Il logo della pagina, partendo da quello scelto nel gestionale. Giovanni lo
 * vuole in italiano o nella lingua originale del film: se quello scelto è in
 * un'altra lingua e TMDB ne ha uno giusto, si prende quello ("La bola negra"
 * aveva il logo americano, con scritto "Now playing in theaters"). Un logo che
 * TMDB non conosce è stato messo a mano: resta.
 */
export function logoGiusto(attuale: string, loghi: LogoTmdb[], originale?: string | null): string {
  if (!attuale) return scegliLogo(loghi, originale);
  const lingua = loghi.find(l => l.file_path === attuale)?.iso_639_1;
  if (!lingua || lingua === 'it' || lingua === originale) return attuale;
  return scegliLogo(loghi.filter(l => l.iso_639_1 === 'it' || l.iso_639_1 === originale), originale) || attuale;
}

/** Un logo è a colori se lo è almeno questa parte (l'occhio rosso dei "Figli degli uomini" basta). */
const A_COLORI = 0.05;
/** Da qui in su il colore è il logo, non un dettaglio: a parità di tutto si preferisce. */
const PIENO = 0.3;

const piatto = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/**
 * I loghi fra cui cercarne uno a colori, i più votati per primi: in italiano,
 * nella lingua originale, e in inglese solo se in inglese il film si chiama
 * uguale ("La Gradiva"): lì la lingua segnata su TMDB non cambia la scritta.
 */
export function candidatiAColori(loghi: LogoTmdb[], originale: string, titoli: { inglese: string; originale: string; italiano: string }): string[] {
  const inglese = piatto(titoli.inglese);
  const stessoTitolo = inglese !== '' && (inglese === piatto(titoli.originale) || inglese === piatto(titoli.italiano));
  const lingue = ['it', originale, stessoTitolo ? 'en' : ''].filter(Boolean);
  return loghi.filter(l => l.iso_639_1 && lingue.includes(l.iso_639_1)).map(l => l.file_path).slice(0, 24);
}

/** Il primo logo colorato per davvero; se no quello che ha più colore; se no quello di adesso. */
export function piuColorato(attuale: string, colori: { path: string; colore: number }[]): string {
  return (colori.find(c => c.colore >= PIENO) ?? colori.filter(c => c.colore >= A_COLORI).sort((a, b) => b.colore - a.colore)[0])?.path ?? attuale;
}

/** Quanta parte di un logo è colorata: si misura in piccolo, una volta al mese. */
const coloreDi = unstable_cache(async (path: string) => quantoColore((await pixel(await scarica('w185', path), 120)).data), ['film-logo-colore-v1'], { revalidate: MESE });

/** I loghi che TMDB ha di un film, in cache per un giorno: può averne aggiunti dopo. Non si scrive niente. */
const chiediLoghi = unstable_cache(async (tmdbId: string): Promise<{ loghi: LogoTmdb[]; originale: string; titolo: string; titoloOriginale: string }> => {
  const res = await fetch(`${TMDB_BASE_URL}/movie/${tmdbId}?append_to_response=images&api_key=${TMDB_API_KEY}`, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`TMDB movie ${tmdbId}: ${res.status}`);
  const d = await res.json();
  return {
    loghi: ((d.images?.logos ?? []) as LogoTmdb[]).map(l => ({ file_path: l.file_path, iso_639_1: l.iso_639_1 })),
    originale: d.original_language ?? '',
    titolo: d.title ?? '',
    titoloOriginale: d.original_title ?? '',
  };
}, ['film-loghi-tmdb-v2'], { revalidate: 60 * 60 * 24 });

/**
 * Il logo della pagina: quello giusto per lingua, e a colori se ce n'è uno
 * (Giovanni, 23 dicembre 2026), perché è il logo a tingere l'alone. Se quello
 * scelto nel gestionale è già a colori resta lui.
 */
export async function trovaLogo(tmdbId: number, attuale: string, italiano: string): Promise<string> {
  const t = await piano('ricerca', chiediLoghi(String(tmdbId)));
  if (!t) return attuale;
  const giusto = logoGiusto(attuale, t.loghi, t.originale);
  const misura = async (path: string) => ({ path, colore: (FILE_LOGO.test(path.slice(1)) && await piano('colore', coloreDi(path))) || 0 });
  if (giusto && (await misura(giusto)).colore >= A_COLORI) return giusto;
  const candidati = candidatiAColori(t.loghi, t.originale, { inglese: t.titolo, originale: t.titoloOriginale, italiano });
  return piuColorato(giusto, await Promise.all(candidati.filter(p => p !== giusto).map(misura)));
}

// ─── I loghi della home ───────────────────────────────────────────────────

/** Il logo di un film nei titoli di coda della home. */
export interface LogoSala extends LogoPagina {
  /** Il logo dice il film con un altro nome ("Incendies"): sotto va scritto il titolo in sala. */
  altroNome: boolean;
}

/** Oltre questo tempo la home non aspetta TMDB: quel film esce col titolo scritto. */
const PAZIENZA = 3000;

/** Il titolo in sala non è quello scritto nel logo: lo dice la lingua del logo. */
export function altroNome(italiano: string, lingua: string | null | undefined, t: { originale: string; titolo: string; titoloOriginale: string }): boolean {
  if (!lingua || lingua === 'it') return false;
  const scritti = [lingua === 'en' ? t.titolo : '', lingua === t.originale ? t.titoloOriginale : ''].filter(Boolean);
  return !scritti.some(x => piatto(x) === piatto(italiano));
}

async function logoInSala(tmdbId: number, attuale: string, italiano: string): Promise<LogoSala | null> {
  const t = await piano('ricerca', chiediLoghi(String(tmdbId)));
  const path = t ? logoGiusto(attuale, t.loghi, t.originale) : attuale;
  const file = path.replace(/^\//, '');
  if (!FILE_LOGO.test(file)) return null;
  const logo = await piano('logo', conCacheLogo(`/${file}`));
  if (!logo) return null;
  return { file, forma: logo.forma, altroNome: !!t && altroNome(italiano, t.loghi.find(l => l.file_path === path)?.iso_639_1, t) };
}

/** Ogni film col suo logo pronto per i titoli di coda: quello giusto per lingua, dalla cache. */
export async function withLoghiInSala<T extends { id: number; title: string; logo_path?: string | null }>(movies: T[]): Promise<(T & { logoSala: LogoSala | null })[]> {
  return Promise.all(movies.map(async m => {
    const attuale = m.logo_path && m.logo_path !== 'none' ? m.logo_path : '';
    let timer: ReturnType<typeof setTimeout> | undefined;
    const basta = new Promise<null>(ok => { timer = setTimeout(() => ok(null), PAZIENZA); });
    const logoSala = await Promise.race([logoInSala(m.id, attuale, m.title), basta]);
    clearTimeout(timer);
    return { ...m, logoSala };
  }));
}
