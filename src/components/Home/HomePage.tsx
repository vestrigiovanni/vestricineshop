'use client';

import { useMemo, useRef } from 'react';
import useSWR from 'swr';
import { buildProgramma, type Programma } from './programma';
import type { Film, Show } from './shared';
import { Ambiente, LuceProvider } from './Luce';
import { useMotore } from './motore';
import { useLeggero } from './leggero';
import Apertura from './Apertura';
import Speciale from './Speciale';
import { IntermezzoBanner, IntermezzoQuinte, IntermezzoTrailer } from './Intermezzi';
import { specialeInSala, type ProiezioneSpeciale } from './proiezioneSpeciale';
import Oggi from './Oggi';
import Prossimi from './Prossimi';
import Trailer, { Silenzio } from './Trailer';
import Lontani from './Lontani';
import Pareti from './Pareti';
import type { Parete } from './parete';
import Tutto from './Tutto';
import './sala.css';
import base from './Home.module.css';

const fetcher = (url: string) => fetch(url).then(res => res.json());

interface Props {
  movies: Film[];
  /** Le proiezioni speciali accese nel gestionale. */
  speciali?: ProiezioneSpeciale[];
  /** I film di «Più avanti» che hanno la loro parete, coi dati per farla. */
  pareti?: Parete[];
  /** L'istante usato dal server: la regia lo riusa, così la pagina idratata è identica. */
  nowIso: string;
  initialAvailability?: Record<number, boolean>;
}

/**
 * La home, rifatta il 26 ottobre 2026 con la skill scroll-craft (brief in
 * docs/scrollcraft/builds/vestri-sala/BRIEF.md). Una galleria che va dal film
 * più vicino al più lontano, calma all'inizio e intensa alla fine, in una
 * stanza buia che prende la luce del film che hai davanti.
 *
 * Il motore di scroll-craft (src/vendor/scrollcraft) fissa gli atti con
 * `position: sticky` e pubblica il loro progresso in `--sc-p`: lo scorrimento
 * resta quello del browser (il 19 ottobre Lenis, che lo rifaceva in
 * JavaScript, andava a scatti su Firefox).
 */
export default function HomePage({ movies, speciali = [], pareti = [], nowIso, initialAvailability }: Props) {
  const now = useMemo(() => new Date(nowIso), [nowIso]);
  const root = useRef<HTMLDivElement>(null);
  const { data: availability } = useSWR<Record<string, boolean>>('/api/availability', fetcher, {
    refreshInterval: 30000,
    revalidateOnFocus: true,
    fallbackData: initialAvailability,
  });

  // Esaurito resta esaurito: il dato dal vivo può solo aggiungere.
  const live: Film[] = useMemo(() => {
    if (!availability) return movies;
    return movies.map(m => ({
      ...m,
      subevents: m.subevents.map(se => ({ ...se, isSoldOut: se.isSoldOut || availability[se.id] === true || availability[String(se.id)] === true })),
    }));
  }, [movies, availability]);

  // La regia si fa sui film come arrivano dal server: la disponibilità dal vivo
  // cambia i Prenota, non la forma della pagina (il motore ha già misurato gli atti).
  // La proiezione speciale, finché è in programma, apre la pagina da sola: esce
  // dalla fila degli atti e resta nel programma completo, con gli altri film.
  const speciale = useMemo(() => specialeInSala(movies, now, speciali), [movies, now, speciali]);
  const struttura = useMemo(() => {
    const tutti = buildProgramma(movies, now);
    const regia = speciale ? buildProgramma(movies.filter(m => m.id !== speciale.movie.id), now) : tutti;
    return regia && tutti ? { ...regia, film: tutti.film, giorni: tutti.giorni } : tutti;
  }, [movies, now, speciale]);
  const plan = useMemo(() => (struttura ? aggiorna(struttura, live) : null), [struttura, live]);

  useMotore(root);
  useLeggero(root);

  if (!plan) {
    return <section className={base.home} style={{ minHeight: '70vh', display: 'grid', placeItems: 'center' }}><p className={base.logoTesto} style={{ fontSize: 40 }}>Nessun film in programmazione.</p></section>;
  }

  const filmLuce = plan.film.map(x => x.movie);
  // Coi dati dal vivo (gli esauriti); la forma della pagina resta quella del server.
  const conParete = pareti.filter(p => plan.lontani.some(x => x.movie.id === p.id));
  const specialeVivo = speciale && (specialeInSala(live, now, speciali) ?? speciale);

  return (
    <LuceProvider films={filmLuce} root={root}>
      <div ref={root} className={base.home}>
        <Ambiente films={filmLuce} />
        <h1 className={base.nascosto}>Vestri Cinema: i film in sala</h1>
        <div className={base.atti}>
          {specialeVivo && <Speciale dati={specialeVivo} now={now} />}
          <Apertura film={plan.primo.movie} show={plan.primo.show} now={now} />
          {plan.oggi.length > 0 && <Oggi slots={plan.oggi} now={now} />}
          {/* Gli intermezzi della proiezione speciale, distanti fra loro: chi scorre la ritrova. */}
          {specialeVivo && <IntermezzoBanner dati={specialeVivo} now={now} />}
          {plan.prossimi.length > 0 && <Prossimi slots={plan.prossimi} lontani={plan.lontani.length + (plan.trailer ? 1 : 0)} now={now} />}
          {specialeVivo && <IntermezzoQuinte dati={specialeVivo} now={now} />}
          {plan.trailer && <Silenzio film={plan.trailer.slot.movie} />}
          {plan.trailer && <Trailer slot={plan.trailer.slot} trailerKey={plan.trailer.key} now={now} />}
          {conParete.length > 0
            ? <Pareti slots={plan.lontani} pareti={conParete} now={now} />
            : plan.lontani.length > 0 && <Lontani slots={plan.lontani} now={now} dopoIlBuio={!!plan.trailer} />}
          {specialeVivo && <IntermezzoTrailer dati={specialeVivo} now={now} />}
          <Tutto film={plan.film} giorni={plan.giorni} now={now} />
        </div>
      </div>
    </LuceProvider>
  );
}

/**
 * La stessa struttura coi dati dal vivo: ogni film e ogni spettacolo vengono
 * sostituiti dalla loro versione aggiornata (esauriti compresi).
 */
function aggiorna(p: Programma<Film>, live: Film[]): Programma<Film> {
  const filmDi = new Map(live.map(m => [m.id, m]));
  const slot = (x: { movie: Film; show: Show }) => {
    const movie = filmDi.get(x.movie.id) || x.movie;
    return { movie, show: movie.subevents.find(s => s.id === x.show.id) || x.show };
  };
  return {
    primo: slot(p.primo),
    oggi: p.oggi.map(slot),
    prossimi: p.prossimi.map(slot),
    trailer: p.trailer && { slot: slot(p.trailer.slot), key: p.trailer.key },
    lontani: p.lontani.map(slot),
    giorni: p.giorni.map(g => ({ dayKey: g.dayKey, slots: g.slots.map(slot) })),
    film: p.film.map(slot),
  };
}
