import { FULL_LANGUAGE_NAMES } from '@/constants/languages';
import { PROJECTION_SPECS } from '@/constants/projectionSpecs';
import { formatDayAndMonth, formatInCinema, toCinemaDayKey } from '@/utils/cinemaDate';
import { normalizeRating } from '@/utils/ratingUtils';
import { giornoDi, maiuscola, quando, sala, unisci, type Film, type Show } from '../Home/metadati';

/**
 * Le parole della pagina del film: come si scrivono i giorni, gli orari e le
 * specifiche di ogni proiezione. Solo testo, niente React, così si prova coi
 * test. Un dato che manca non lascia tracce.
 */

const pulito = (t?: string | null) => (t || '').trim();

/**
 * Le lingue in programmazione sono scritte in modi diversi ("INGLESE", "ITA",
 * "Inglese"): sulla pagina si leggono tutte allo stesso modo.
 */
function nomeLingua(t?: string | null): string {
  const l = pulito(t);
  if (!l) return '';
  if (/^(lingua |versione )?originale$|^v\.?o\.?$/i.test(l)) return 'Versione originale';
  return FULL_LANGUAGE_NAMES[l.toUpperCase()] || maiuscola(l.toLowerCase());
}

/** "Inglese", "Versione originale". */
export const parlato = (s: Show) => nomeLingua(s.language);

/** "Sottotitoli in italiano", "Senza sottotitoli" se lo dice la programmazione, niente se non lo dice. */
export function sottotitoli(s: Show): string {
  const t = pulito(s.subtitles);
  if (!t) return '';
  if (/^(nessun[oai]?|no|none|-)$/i.test(t)) return 'Senza sottotitoli';
  return `Sottotitoli in ${nomeLingua(t).toLowerCase()}`;
}

/** "Sala Agostino Fossati": il numero davanti ("24 SALA AGOSTINO FOSSATI") è un codice interno. */
export const nomeSala = (s: Show) => sala({ ...s, roomName: pulito(s.roomName).replace(/^\d+\s+(?=sala\b)/i, '') });

/** Come si proietta: i bollini, il formato e la riga libera, ognuno con la sua spiegazione se c'è. */
export function formato(s: Show): { nome: string; spiega: string }[] {
  const bollini = (s.specs || []).map(codice => {
    const spec = PROJECTION_SPECS.find(x => x.code === codice);
    const nome = codice === 'IMAX' ? 'Versione IMAX' : spec?.adminLabel || codice;
    return { nome, spiega: spec?.description || '' };
  });
  const liberi = [s.format, s.specsNote].map(pulito).filter(t => t && !/^versione originale$/i.test(t));
  return [...bollini, ...liberi.map(nome => ({ nome, spiega: '' }))];
}

/** Il bollino dell'età e la sua frase, come li scrive la classificazione italiana. */
export function eta(film: Film): { sigla: string; frase: string; limite: boolean } {
  const sigla = normalizeRating(film.rating);
  const n = parseInt(sigla);
  if (!n) return { sigla: 'T', frase: 'Per tutti', limite: false };
  return { sigla, frase: `${n >= 14 ? 'Vietato' : 'Non adatto'} ai minori di ${n} anni`, limite: true };
}

export interface PostiLiberi { liberi: number | null; tutti: number | null; frase: string; stato: 'esaurito' | 'ultimi' | 'liberi' }

/** I posti di una proiezione: quanti ne restano, quando il conto c'è. */
export function postiLiberi(s: Show): PostiLiberi {
  const tutti = typeof s.totalSeats === 'number' && s.totalSeats > 0 ? s.totalSeats : null;
  const contati = typeof s.availableSeats === 'number' && s.availableSeats >= 0 ? s.availableSeats : null;
  if (s.isSoldOut || contati === 0) return { liberi: 0, tutti, frase: 'Esaurito', stato: 'esaurito' };
  if (contati === null) return { liberi: null, tutti, frase: 'Posti disponibili', stato: 'liberi' };
  const ultimi = tutti !== null && contati <= Math.max(1, Math.floor(tutti / 4));
  return {
    liberi: contati, tutti,
    frase: contati === 1 ? 'Ultimo posto' : ultimi ? `Ultimi ${contati} posti` : `${contati} posti liberi`,
    stato: ultimi ? 'ultimi' : 'liberi',
  };
}

export interface GiornoInSala {
  chiave: string;
  /** "Oggi", "Domani", "Sabato". */
  nome: string;
  /** "27 dicembre" */
  data: string;
  /** "sab", "27", "dic": per la striscia dei giorni. */
  breve: { settimana: string; numero: string; mese: string };
  spettacoli: Show[];
}

/** Gli spettacoli ancora da venire, giorno per giorno, in ordine. */
export function perGiorno(shows: Show[], now: Date): GiornoInSala[] {
  const giorni: GiornoInSala[] = [];
  for (const s of [...shows].sort((a, b) => a.date.localeCompare(b.date))) {
    const chiave = toCinemaDayKey(s.date);
    const ultimo = giorni[giorni.length - 1];
    if (ultimo?.chiave === chiave) { ultimo.spettacoli.push(s); continue; }
    const g = giornoDi(s.date, now);
    giorni.push({
      chiave,
      nome: g === 'Oggi' || g === 'Domani' ? g : maiuscola(formatInCinema(s.date, 'EEEE')),
      data: formatDayAndMonth(s.date),
      breve: { settimana: formatInCinema(s.date, 'eee'), numero: formatInCinema(s.date, 'd'), mese: formatInCinema(s.date, 'MMM') },
      spettacoli: [s],
    });
  }
  return giorni;
}

export interface Scelta {
  /** La proiezione già scelta quando si apre la pagina. */
  scelto: Show | null;
  /** Una riga per chi apre un link vecchio: perché non vede la proiezione che si aspettava. */
  avviso: string;
}

/**
 * Quale proiezione è scelta aprendo la pagina: quella del link, se c'è ancora;
 * sennò la prossima coi posti liberi, dicendolo.
 */
export function scegliSpettacolo(shows: Show[], richiesto: number | null | undefined, now: Date): Scelta {
  const inFila = [...shows].sort((a, b) => a.date.localeCompare(b.date));
  const prossimo = inFila.find(s => postiLiberi(s).stato !== 'esaurito') || inFila[0] || null;
  if (!richiesto) return { scelto: prossimo, avviso: '' };
  const suo = inFila.find(s => s.id === richiesto);
  if (!suo) return { scelto: prossimo, avviso: prossimo ? 'La proiezione di questo link non è più in programma. Ecco le prossime.' : '' };
  if (postiLiberi(suo).stato !== 'esaurito') return { scelto: suo, avviso: '' };
  const altre = prossimo && prossimo.id !== suo.id && postiLiberi(prossimo).stato !== 'esaurito';
  return { scelto: suo, avviso: `${maiuscola(quando(suo, now))} i posti sono finiti.${altre ? ' Ci sono altre proiezioni.' : ''}` };
}

/** "Sala Agostino Fossati · Inglese, sottotitoli in italiano · 4K": tutto su una riga. */
export function inBreve(s: Show): string {
  const sub = sottotitoli(s);
  return unisci([nomeSala(s), [parlato(s), sub && (parlato(s) ? sub.toLowerCase() : sub)].filter(Boolean).join(', '), ...formato(s).map(f => f.nome)]);
}

/** "In sala dal 24 al 30 dicembre", "In sala il 27 dicembre": per l'anteprima del film. */
export function periodoInSala(shows: Show[]): string {
  if (!shows.length) return '';
  const date = shows.map(s => s.date).sort();
  const primo = formatDayAndMonth(date[0]), ultimo = formatDayAndMonth(date[date.length - 1]);
  const elisa = (prep: string, giorno: string) => (/^(1|8|11) /.test(`${giorno} `) ? `${prep}l'${giorno}` : `${prep} ${giorno}`);
  if (primo === ultimo) return `In sala ${/^(1|8|11)\b/.test(primo) ? `l'${primo}` : `il ${primo}`}`;
  const [g, mese] = primo.split(' ');
  return `In sala ${elisa('dal', mese === ultimo.split(' ')[1] ? g : primo)} ${elisa('al', ultimo)}`;
}
