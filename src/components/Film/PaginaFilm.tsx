'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useMotionValue, useMotionValueEvent } from 'motion/react';
import useSWR from 'swr';
import type { DatiPagina } from '@/services/paginaFilm';
import { idSpettacolo, linkFilm } from '@/utils/linkFilm';
import BookingDrawer from '../BookingDrawer/BookingDrawer';
import { choicesFromShowcase } from '../BookingDrawer/showChoices';
import { varDi } from '../Home/Luce';
import { useLeggero } from '../Home/leggero';
import type { Film, Show } from '../Home/metadati';
import '../Home/sala.css';
import base from '../Home/Home.module.css';
import Apertura from './Apertura';
import Banco from './Banco';
import Condividi from './Condividi';
import Giorni from './Giorni';
import Racconto from './Racconto';
import Schermo from './Schermo';
import { perGiorno } from './dati';
import { ScorrimentoProvider, useCreaScorrimento, useGirato, useMenoMovimento, useTatto } from './scorrimento';
import s from './PaginaFilm.module.css';

const leggi = (url: string) => fetch(url).then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));

interface Posto { available?: boolean; blocked?: unknown; orderposition?: unknown; cartposition?: unknown }

/**
 * La pagina di un film (23 dicembre 2026, chiesta da Giovanni): il logo nella
 * sua luce, che scorrendo si fa piccolo e lascia salire i giorni coi posti
 * liberi; il racconto, in tre quadri; e dietro a tutto il trailer, che in fondo
 * resta da solo a tutto schermo. Ci portano tutti i Prenota del
 * sito, e si prenota da qui.
 *
 * Tutto quello che si muove segue lo scorrimento o il dito, non un orologio, e
 * si muove solo con `transform` e `opacity`.
 */
export default function PaginaFilm({ dati, sceltoId, avviso, dalLink }: {
  dati: DatiPagina;
  /** La proiezione già scelta: quella del link, o la prossima coi posti. */
  sceltoId: number | null;
  avviso: string;
  /** Si è arrivati dal link di una proiezione: il banco con Prenota c'è da subito. */
  dalLink: boolean;
}) {
  const now = useMemo(() => new Date(dati.adesso), [dati.adesso]);
  const root = useRef<HTMLDivElement>(null), campo = useRef<HTMLDivElement>(null), finale = useRef<HTMLElement>(null);
  const spento = useMenoMovimento();
  // Tornando indietro col browser la pagina rinasce com'era arrivata dal server,
  // ma l'indirizzo dice già quale proiezione si era scelta. Con un avviso no: lì
  // l'indirizzo è quello di una proiezione che non si può più prenotare.
  const [id, setId] = useState(() => {
    const suo = typeof window === 'undefined' || avviso ? null : idSpettacolo(window.location.pathname.split('/')[3]);
    return suo && dati.film.subevents.some(x => x.id === suo) ? suo : sceltoId;
  });
  const [prenota, setPrenota] = useState(false);
  const [nota, setNota] = useState(avviso);
  const scorrimento = useCreaScorrimento(prenota);
  const { y: corsa, sonda } = scorrimento;
  const tatto = useTatto(campo, spento);
  useLeggero(root);

  // I posti dal vivo: gli esauriti di tutti ogni mezzo minuto, e per la proiezione
  // scelta il conto vero delle poltrone. Possono solo togliere un posto che la
  // pagina credeva libero, mai rimetterne uno in vendita.
  const { data: esauriti } = useSWR<Record<string, boolean>>('/api/availability', leggi, { refreshInterval: 30000 });
  const { data: sala } = useSWR<{ seats?: Posto[] }>(id ? `/api/seats?subeventId=${id}` : null, leggi, { refreshInterval: 60000, dedupingInterval: 20000, shouldRetryOnError: false });
  const film: Film = useMemo(() => {
    const poltrone = sala?.seats?.length ? sala.seats : null;
    const libere = poltrone?.filter(p => p.available !== false && !p.blocked && p.orderposition == null && p.cartposition == null).length;
    return {
      ...dati.film,
      subevents: dati.film.subevents.map(x => ({
        ...x,
        isSoldOut: x.isSoldOut || esauriti?.[String(x.id)] === true,
        ...(x.id === id && poltrone ? { availableSeats: libere, totalSeats: poltrone.length } : {}),
      })),
    };
  }, [dati.film, esauriti, sala, id]);
  const giorni = useMemo(() => perGiorno(film.subevents, now), [film, now]);
  const scelto = film.subevents.find(x => x.id === id) ?? null;

  const scegli = useCallback((show: Show) => {
    setId(show.id);
    setNota('');
    // L'indirizzo diventa quello della proiezione: si può copiare dalla barra del browser.
    window.history.replaceState(null, '', linkFilm(dati.film, show.id));
  }, [dati.film]);

  // Il banco: da subito per chi arriva da un Prenota, al primo scorrimento per gli altri.
  const [su, setSu] = useState(dalLink || !!avviso || !dati.film.subevents.length);
  useMotionValueEvent(corsa, 'change', y => { if (!su && y > innerHeight * 0.16) setSu(true); });

  // La pagina si apre quando il film va già: prima c'è solo il logo che si accende,
  // e non si scorre. Un tocco salta l'attesa; chi torna indietro a metà pagina non aspetta.
  const carico = useMotionValue(0);
  const [aperta, setAperta] = useState(false);
  const apri = useCallback(() => setAperta(true), []);
  useEffect(() => {
    if (aperta) return;
    if (window.scrollY > 10) { const t = setTimeout(apri, 0); return () => clearTimeout(t); }
    const stili = [document.documentElement.style, document.body.style];
    const prima = stili.map(x => x.overflow);
    stili.forEach(x => { x.overflow = 'hidden'; });
    return () => stili.forEach((x, i) => { x.overflow = prima[i]; });
  }, [aperta, apri]);

  // Telefono girato e trailer in fondo: solo il film, senza niente sopra.
  const girato = useGirato(dati.trailers.length > 0 && !prenota);
  const [pieno, setPieno] = useState(false);
  const cinema = girato && pieno;

  // Il nero sta anche fuori dalla pagina: dietro la barra del telefono e quando si tira oltre i bordi.
  useEffect(() => {
    const html = document.documentElement;
    html.style.setProperty('--f-fondo', '#000000');
    const meta = document.createElement('meta');
    meta.name = 'theme-color'; meta.content = '#000000';
    document.head.appendChild(meta);
    return () => { html.style.removeProperty('--f-fondo'); meta.remove(); };
  }, []);

  return (
    <ScorrimentoProvider value={scorrimento}>
      <div className="cabina pubblico" style={{ ...varDi(dati.luce.stanza), background: '#000' }}>
        <div ref={root} className={`${base.home} ${s.pagina}`} data-cinema={cinema ? '' : undefined} data-chiusa={aperta ? undefined : ''}>
          <div ref={sonda} className={s.sonda} aria-hidden />
          {/* Con `key` gli atti rinascono quando si scopre che l'utente vuole meno movimento:
              altrimenti Motion lascia addosso l'opacità del primo fotogramma, e restano al buio. */}
          <Fragment key={spento ? 'fermo' : 'mosso'}>
            <Schermo dati={dati} tatto={tatto} finale={finale} spento={spento} aperta={aperta} carico={carico} onPronto={apri} onPieno={setPieno} />
            <Apertura titolo={film.title} luce={dati.luce} tatto={tatto} campo={campo} carico={carico} aperta={aperta} onSalta={apri} spento={spento}>
              <Giorni film={film} giorni={giorni} sceltoId={id} onScegli={scegli} spento={spento} />
            </Apertura>
            <Racconto dati={dati} spento={spento} />
            {(dati.trailers.length > 0 || dati.fondali.length > 0) && <section ref={finale} className={s.finale} aria-label={dati.trailers.length > 0 ? `Il trailer di ${film.title}` : film.title} />}
          </Fragment>
          <div className={s.velo} aria-hidden />
          <Link href="/" className={s.marchio} aria-label="Vestri Cinema, i film in sala" prefetch={false}>
            <Image src="/assets/vestri-cinema.png" alt="" width={437} height={373} loading="eager" />
          </Link>
          <Condividi className={s.condividi} percorso={linkFilm(film)} titolo={film.title} etichetta="Condividi il film" conTesto />
          <Banco film={film} scelto={scelto} now={now} su={su && !cinema && aperta} avviso={nota} spento={spento} onPrenota={() => setPrenota(true)} />
        </div>
        <BookingDrawer
          isOpen={prenota}
          onClose={() => setPrenota(false)}
          subeventId={id}
          movieTitle={film.title}
          choices={choicesFromShowcase(film.subevents)}
          backdropPath={film.backdrop_path}
        />
      </div>
    </ScorrimentoProvider>
  );
}
