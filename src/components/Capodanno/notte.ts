/**
 * La notte di Capodanno 2026: gli istanti, i fatti e le parole. Solo dati e
 * conti, niente React, così si provano coi test.
 *
 * La pagina vive una sera sola e segue l'orologio vero: prima del film, durante,
 * a mezzanotte, dopo. All'una di notte sparisce. Una regola la tiene insieme:
 * ogni zero grande è una palla nera, quindi mezzanotte (00:00) ne ha quattro.
 */

import { CAPODANNO } from '@/utils/linkFilm';

/** Il film su TMDB. La proiezione su Pretix e l'indirizzo stanno in `linkFilm`, che ci porta tutto il sito. */
export const FILM = 1422041;
export const SPETTACOLO = CAPODANNO.spettacolo;
export const INDIRIZZO = CAPODANNO.indirizzo;

export const INIZIO = CAPODANNO.comincia;
export const MEZZANOTTE = Date.parse('2027-01-01T00:00:00+01:00');
export const FINE = Date.parse('2027-01-01T00:29:00+01:00');
/** All'una di notte la pagina non c'è più. */
export const SPARISCE = CAPODANNO.sparisce;
/** Si prenota fino a due minuti prima dell'inizio, come dice il pannello della prenotazione. */
export const CHIUDE = INIZIO - 2 * 60_000;

export const DURATA = 159;
export const POSTI = 3;

/** La palla scende negli ultimi trentacinque secondi dell'anno; poi dodici rintocchi, uno ogni tre. */
export const DISCESA = 35_000;
export const RINTOCCO = 3_000;
/** Quanto resta a schermo la mezzanotte dal vivo, dopo l'ultimo rintocco. */
export const AUGURI = 9_000;

export type Fase = 'prima' | 'film' | 'nuovo' | 'dopo' | 'sparita';

export function fase(ora: number): Fase {
  if (ora < INIZIO) return 'prima';
  if (ora < MEZZANOTTE) return 'film';
  if (ora < FINE) return 'nuovo';
  return ora < SPARISCE ? 'dopo' : 'sparita';
}

/** Cosa si vede a tutto schermo mentre cambia l'anno: niente, la palla che scende, un rintocco (da 1 a 12), gli auguri. */
export function mezzanotte(ora: number): { scena: 'discesa'; quanto: number } | { scena: 'rintocco'; n: number } | { scena: 'auguri' } | null {
  const t = ora - MEZZANOTTE;
  if (t < -DISCESA || t >= 12 * RINTOCCO + AUGURI) return null;
  if (t < 0) return { scena: 'discesa', quanto: 1 + t / DISCESA };
  if (t < 12 * RINTOCCO) return { scena: 'rintocco', n: Math.floor(t / RINTOCCO) + 1 };
  return { scena: 'auguri' };
}

const due = (n: number) => String(n).padStart(2, '0');

/** Ore, minuti e secondi che mancano, mai sotto zero: "9:05:12". */
export function manca(ora: number, a: number): string {
  const s = Math.max(0, Math.ceil((a - ora) / 1000));
  return `${Math.floor(s / 3600)}:${due(Math.floor(s / 60) % 60)}:${due(s % 60)}`;
}

/** La stessa cosa detta a voce: "9 ore e 5 minuti", "4 minuti", "20 secondi". */
export function mancaDetto(ora: number, a: number): string {
  const s = Math.max(0, Math.ceil((a - ora) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const dire = (n: number, uno: string, tanti: string) => `${n} ${n === 1 ? uno : tanti}`;
  if (h) return [dire(h, 'ora', 'ore'), m && dire(m, 'minuto', 'minuti')].filter(Boolean).join(' e ');
  return m ? dire(m, 'minuto', 'minuti') : dire(s, 'secondo', 'secondi');
}

/** A che minuto è il film adesso (da 1), o null se non è in corso. */
export const minuto = (ora: number) => (ora >= INIZIO && ora < FINE ? Math.floor((ora - INIZIO) / 60_000) + 1 : null);

/** Un'ora di quella notte scritta nell'indirizzo: "23:59:20" (dopo mezzanotte si intende il 1° gennaio). */
export function oraDiProva(testo: string | null | undefined): number | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec((testo || '').trim());
  if (!m) return null;
  const secondi = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] || 0);
  return MEZZANOTTE - (secondi >= 6 * 3600 ? 86400_000 : 0) + secondi * 1000;
}

/**
 * Che ore sono per chi guarda. Per i visitatori sempre quella vera, e dopo
 * l'una la pagina non c'è più. Chi è dentro al gestionale può scegliere un'ora
 * di quella notte (`/capodanno?ora=23:59:20`) e rivederla com'era: `ricordo`
 * vuol dire che la notte è passata davvero.
 */
export function oraPer(ora: string | undefined, gestionale: boolean, adesso = Date.now()) {
  const prova = gestionale ? oraDiProva(ora) : null;
  return { prova, server: prova ?? adesso, ricordo: prova !== null && adesso >= SPARISCE };
}

/** I momenti della notte da rivedere, elencati nel gestionale (stanza Speciale). */
export const MOMENTI = [
  { ora: '15:45', nome: 'Il pomeriggio del 31', testo: 'Il 2026 color acqua, e tutto l’anno da scorrere.' },
  { ora: '23:00', nome: 'Durante il film', testo: 'La pagina conta i minuti insieme alla sala.' },
  { ora: '23:59:20', nome: 'Mezzanotte', testo: 'Scende la palla, poi i dodici rintocchi e i fuochi.' },
  { ora: '00:12', nome: 'Il 2027', testo: 'È diventata rosa, e il film va ancora avanti.' },
  { ora: '00:59:45', nome: 'La scomparsa', testo: 'Gli ultimi quindici secondi.' },
];

/** Le altre date del film, com'erano quella notte: poi escono dal programma, e chi la rivede le trova ancora. */
export const ALTRE_DATE = [
  { id: 5306483, quando: 'venerdì 1 gennaio alle 13:00' },
  { id: 5306496, quando: 'domenica 3 gennaio alle 10:00' },
];

/** Dodici rintocchi, dodici numeri di stanotte. L'ultimo è uno zero, cioè la palla. */
export const RINTOCCHI: { n: string; detto?: string; testo: string }[] = [
  { n: '3', testo: 'Le poltrone della Sala Niccolini.' },
  { n: '159', testo: 'I minuti del film.' },
  { n: '130', testo: 'Il minuto del film in cui arriva la mezzanotte.' },
  { n: '29', testo: 'I minuti che restano da vedere nel 2027.' },
  { n: '4', testo: 'Le pagine che García Lorca scrisse di «La bola negra» prima di fermarsi.' },
  { n: '14', testo: 'I giorni che mancano all’uscita nei cinema italiani.' },
  { n: '519', testo: 'I film diversi passati quest’anno al Vestri Cinema.' },
  { n: '1.879', detto: '1879', testo: 'Le proiezioni del 2026. Questa è l’ultima a cominciare.' },
  { n: '5.000', detto: 'quasi 5000', testo: 'Quasi: le proiezioni dal novembre 2022. Nessuna era mai cominciata in un anno e finita in quello dopo.' },
  { n: '12', testo: 'I chicchi d’uva che in Spagna si mangiano a mezzanotte, uno per rintocco.' },
  { n: '1', testo: 'L’ora di notte in cui questa pagina scompare.' },
  { n: '0', testo: 'Le volte che questa notte ricapiterà.' },
];

export interface Tappa { ora: string; quando: number; testo: string; nota?: string; dove?: string }

/**
 * La notte, ora per ora. Sole e luna sono calcolati per la città del cinema e
 * arrotondati a cinque minuti.
 */
export const TAPPE: Tappa[] = [
  { ora: '10:00', quando: Date.parse('2026-12-31T10:00:00+01:00'), testo: 'Comincia l’ultimo giorno di proiezioni, con «Under the Skin».' },
  { ora: '16:50', quando: Date.parse('2026-12-31T16:50:00+01:00'), testo: 'L’ultimo tramonto del 2026.' },
  { ora: '21:50', quando: INIZIO, testo: 'In Sala Niccolini si spengono le luci.' },
  { ora: '00:00', quando: MEZZANOTTE, testo: 'Minuto 130. Comincia il 2027.', nota: 'Quattro zeri, quattro palle nere.' },
  { ora: '00:29', quando: FINE, testo: 'Il film finisce. Si riaccendono le luci.' },
  { ora: '01:00', quando: SPARISCE, testo: 'Questa pagina scompare.' },
  { ora: '02:05', quando: Date.parse('2027-01-01T02:05:00+01:00'), testo: 'Sorge la luna, uno spicchio calante.' },
  { ora: '13:00', quando: Date.parse('2027-01-01T13:00:00+01:00'), testo: '«La bola negra» torna in Sala Agostino Fossati.', dove: 'ritorno' },
];

/** Dove sta la palla lungo le tappe: 1,5 vuol dire a metà strada fra la seconda e la terza. */
export function lungoLaNotte(ora: number, tappe: { quando: number }[] = TAPPE): number {
  if (ora <= tappe[0].quando) return 0;
  const i = tappe.findIndex(t => t.quando > ora);
  if (i < 0) return tappe.length - 1;
  return i - 1 + (ora - tappe[i - 1].quando) / (tappe[i].quando - tappe[i - 1].quando);
}

/** Le tre storie del film. Le foto sono fotogrammi ufficiali (TMDB), salvati qui perché la pagina resti intera negli anni; `centro` è dove tagliare il tondo. */
export const EPOCHE = [
  { anno: '1932', foto: '/capodanno/1932.webp', centro: '50% 50%', testo: 'Carlos vuole entrare al Casino di Granada. Lo respingono perché è omosessuale.', alt: 'Un ragazzo in abito bianco, solo in mezzo a un salone' },
  { anno: '1937', foto: '/capodanno/1937.webp', centro: '55% 50%', testo: 'Sebastián, soldato dei nazionalisti, sorveglia un prigioniero ferito. È Rafael, della compagnia teatrale di Lorca, e gli chiede di salvare un manoscritto.', alt: 'Due uomini fronte contro fronte, uno in uniforme e uno con la camicia macchiata di sangue' },
  { anno: '2017', foto: '/capodanno/2017.webp', centro: '55% 50%', testo: 'Alberto eredita quello che resta di quelle pagine.', alt: 'Un uomo e una donna anziana in una biblioteca' },
];

export const LUCERNARIO = '/capodanno/lucernario.webp';

/** I titoli di coda, con gli interpreti accanto ai loro personaggi. */
export const TITOLI: [string, string][] = [
  ['Carlos', 'Milo Quifes'],
  ['Sebastián', 'Guitarricadelafuente'],
  ['Rafael', 'Miguel Bernardeau'],
  ['Alberto', 'Carlos González'],
  ['e con', 'Lola Dueñas, Penélope Cruz, Glenn Close, Lorenzo Zurzolo'],
  ['regia', 'Javier Ambrossi e Javier Calvo'],
  ['fotografia', 'Gris Jordana'],
  ['montaggio', 'Alberto Gutiérrez'],
  ['musica', 'Raül Refree'],
  ['premi', 'Miglior regia a Cannes, premio del pubblico a Toronto e a San Sebastián'],
  ['lingua', 'Spagnolo, con i sottotitoli in italiano'],
  ['in Italia', 'Dal 14 gennaio 2027'],
];

// ─── L'anno del cinema, un punto per giorno ───────────────────────────────

const PRIMO = Date.UTC(2026, 0, 1);
const GIORNO = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** Il giorno `i` del 2026 (0 è Capodanno scorso): "giovedì 1 gennaio". */
export const nomeGiorno = (i: number) => GIORNO.format(PRIMO + i * 86400_000).replace(/ 1 /, ' 1° ');

/** Un giorno compatto ("hc.2a j0.7") → gli orari e i film. */
export function leggiGiorno(giorno: string, titoli: string[]): { ora: string; film: string }[] {
  return giorno ? giorno.split(' ').map(x => {
    const [m, t] = x.split('.').map(v => parseInt(v, 36));
    return { ora: `${due(Math.floor(m / 60))}:${due(m % 60)}`, film: titoli[t] };
  }) : [];
}

/** I film di un giorno senza ripetizioni: chi passa due volte si nomina una volta. */
export const filmDelGiorno = (giorno: string, titoli: string[]) => [...new Set(leggiGiorno(giorno, titoli).map(x => x.film))];

const ORO = Math.PI * (3 - Math.sqrt(5));
/**
 * Dove sta il giorno `i` (0-364) nella palla dell'anno: gennaio al centro,
 * dicembre sul bordo, e il 31 dicembre in cima, a mezzanotte. Coordinate da -1 a 1.
 */
export function posto(i: number): { x: number; y: number } {
  const r = Math.sqrt((i + 0.5) / 364.5), a = (i - 364) * ORO - Math.PI / 2;
  return { x: r * Math.cos(a), y: r * Math.sin(a) };
}

/** Il giorno più vicino a un punto della palla, o -1 se si è fuori. */
export function giornoSotto(x: number, y: number): number {
  if (x * x + y * y > 1.12) return -1;
  let meglio = -1, d = Infinity;
  for (let i = 0; i < 365; i++) { const p = posto(i), q = (p.x - x) ** 2 + (p.y - y) ** 2; if (q < d) { d = q; meglio = i; } }
  return meglio;
}
