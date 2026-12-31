/**
 * Gli indirizzi della pagina di un film (23 dicembre 2026).
 *
 * `/film/club-kid-1585239` è il film, `/film/club-kid-1585239/5322839` è una
 * sua proiezione (il numero è quello di Pretix). Conta solo il numero in fondo:
 * il titolo è lì per chi legge il link, e se cambia i link vecchi valgono lo
 * stesso. Solo testo, niente React: lo usano la home, la pagina, le anteprime
 * e i vecchi indirizzi.
 */
export const SITO = 'https://vestricinema.com';

/** "La cronologia dell’acqua" → "la-cronologia-dell-acqua". Un titolo senza lettere latine dà una stringa vuota. */
export function titoloInLink(titolo: string): string {
  return titolo
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/ø/g, 'o')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

interface FilmDaLinkare { id: number; title: string }

export function slugFilm({ id, title }: FilmDaLinkare): string {
  const titolo = titoloInLink(title);
  return titolo ? `${titolo}-${id}` : String(id);
}

/**
 * La notte di Capodanno 2026 ha una pagina tutta sua: finché c'è, il link di
 * quella proiezione porta lì. All'una scompare, e il link torna quello di tutte.
 */
export const CAPODANNO = {
  spettacolo: 5328086,
  indirizzo: '/capodanno',
  comincia: Date.parse('2026-12-31T21:50:00+01:00'),
  sparisce: Date.parse('2027-01-01T01:00:00+01:00'),
};

/** L'indirizzo della pagina del film, o di una sua proiezione. */
export function linkFilm(film: FilmDaLinkare, spettacolo?: number | null, adesso = Date.now()): string {
  if (spettacolo === CAPODANNO.spettacolo && adesso < CAPODANNO.sparisce) return CAPODANNO.indirizzo;
  const base = `/film/${slugFilm(film)}`;
  return spettacolo ? `${base}/${spettacolo}` : base;
}

/**
 * Il numero TMDB in fondo all'indirizzo: "blade-runner-2049-335984" → 335984.
 * Vale anche il numero da solo (`/film/334`). Il resto non conta.
 */
export function idDaSlug(slug: string | null | undefined): number | null {
  const m = (slug || '').match(/(?:^|-)(\d{1,9})$/);
  const id = m ? Number(m[1]) : 0;
  return id > 0 ? id : null;
}

/** Il numero di una proiezione, o niente se non è un numero. */
export function idSpettacolo(valore: string | string[] | null | undefined): number | null {
  const v = Array.isArray(valore) ? valore[0] : valore;
  return v && /^\d{1,9}$/.test(v) && Number(v) > 0 ? Number(v) : null;
}

/**
 * I link già condivisi prima della pagina del film: `/?film=334` e
 * `/?film=334&subevent=1` (dove arrivava anche `/movie/334`). Diventano la
 * pagina del film, con la proiezione scelta se il link la portava.
 */
export function daVecchioLink(film: string | string[] | undefined, subevent?: string | string[]): string | null {
  const id = idSpettacolo(film);
  if (!id) return null;
  const spettacolo = idSpettacolo(subevent);
  return spettacolo ? `/film/${id}/${spettacolo}` : `/film/${id}`;
}
