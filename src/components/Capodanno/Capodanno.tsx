'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import useSWR from 'swr';
import type { ShowChoice } from '../BookingDrawer/showChoices';
import { useMenoMovimento } from '../Film/scorrimento';
import { useLeggero } from '../Home/leggero';
import { Conto } from './Conto';
import Dopo, { type Poltrona } from './Dopo';
import Film from './Film';
import Mezzanotte from './Mezzanotte';
import Rintocchi from './Rintocchi';
import Scomparsa from './Scomparsa';
import Viaggio from './Viaggio';
import { CHIUDE, DURATA, POSTI, SPARISCE, SPETTACOLO, fase as faseDi, minuto } from './notte';
import { metti, useOrologio } from './orologio';
import s from './Capodanno.module.css';

const BookingDrawer = dynamic(() => import('../BookingDrawer/BookingDrawer'), { ssr: false });

const leggi = (url: string) => fetch(url).then(r => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
interface Posto { available?: boolean; blocked?: unknown; orderposition?: unknown; cartposition?: unknown }
const libero = (p: Posto) => p.available !== false && !p.blocked && p.orderposition == null && p.cartposition == null;

export interface DatiCapodanno {
  /** L'istante del server (o l'ora scelta dal gestionale), così l'HTML e il browser partono uguali. */
  server: number;
  /** L'ora di quella notte scelta dal gestionale. */
  prova: number | null;
  /** La notte è passata e la si rivede dal gestionale: tutto com'era, ma non si prenota più. */
  ricordo: boolean;
  trailers: string[];
  scelte: ShowChoice[];
  altre: { id: number; quando: string; link: string }[];
  fondale: string | null;
  linkFilm: string;
}

/**
 * La pagina della notte di Capodanno 2026 (31 dicembre 2026, chiesta da
 * Giovanni): una sera sola, e all'una scompare. Non usa niente della pagina del
 * film: è fatta per una proiezione che comincia in un anno e finisce nell'altro.
 *
 * Il filo è la palla nera del titolo. È lo zero del 2026, scende come quella
 * della Puerta del Sol, passa la mezzanotte e copre tutto. I colori sono quelli
 * del film: acqua il 2026, rosa il 2027, nero la sala.
 */
export default function Capodanno({ server, prova, ricordo, trailers, scelte, altre, fondale, linkFilm }: DatiCapodanno) {
  const root = useRef<HTMLDivElement>(null), fermo = useRef(false);
  const meno = useMenoMovimento();
  useLeggero(root);
  useEffect(() => { if (prova !== null) metti(prova); }, [prova]);

  const fase = useOrologio(faseDi, server);
  const inTempo = useOrologio(o => o < CHIUDE, server);
  const [prenota, setPrenota] = useState(false);
  const [svanita, setSvanita] = useState(false);

  const { data, mutate } = useSWR<{ seats?: Posto[] }>(fase === 'sparita' ? null : `/api/seats?subeventId=${SPETTACOLO}`, leggi, { refreshInterval: 30_000, dedupingInterval: 10_000, shouldRetryOnError: false });
  const poltrone = useMemo<Poltrona[]>(() => Array.from({ length: POSTI }, (_, i) => (data?.seats?.[i] ? libero(data.seats[i]) : null)), [data]);
  const libere = poltrone.filter(p => p === true).length, saputo = poltrone.every(p => p !== null);
  const esaurito = saputo && libere === 0, aperta = inTempo && !esaurito;

  const apri = useCallback(() => {
    if (ricordo) return document.getElementById('poltrone')?.scrollIntoView();
    fermo.current = true; setPrenota(true);
  }, [ricordo]);
  const chiudi = useCallback(() => { setPrenota(false); void mutate(); }, [mutate]);
  // Il pannello rimette lo scorrimento dov'era quando si chiude: la regia riparte dopo.
  useEffect(() => { if (!prenota) { const t = setTimeout(() => { fermo.current = false; window.dispatchEvent(new Event('scroll')); }, 60); return () => clearTimeout(t); } }, [prenota]);

  // Il colore della barra del telefono, e di quello che si vede tirando la pagina, segue la sezione.
  const [banco, setBanco] = useState(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const html = document.documentElement, era = html.style.backgroundColor, corpo = document.body.style.backgroundColor;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const oss = new IntersectionObserver(voci => {
      for (const v of voci) {
        if (!v.isIntersecting) continue;
        const t = (v.target as HTMLElement).dataset.tinta!;
        meta?.setAttribute('content', t); html.style.backgroundColor = document.body.style.backgroundColor = t;
      }
    }, { rootMargin: '-1px 0px -98% 0px' });
    el.querySelectorAll('[data-tinta]').forEach(x => oss.observe(x));
    // Il Prenota in basso sparisce dove ce n'è già uno grande.
    const vicini = new Set<Element>(), ossBanco = new IntersectionObserver(voci => {
      voci.forEach(v => (v.isIntersecting ? vicini.add(v.target) : vicini.delete(v.target)));
      setBanco(vicini.size === 0);
    });
    el.querySelectorAll('[data-banco]').forEach(x => ossBanco.observe(x));
    return () => { oss.disconnect(); ossBanco.disconnect(); html.style.backgroundColor = era; document.body.style.backgroundColor = corpo; };
  }, [fase]);

  if (svanita || (fase === 'sparita' && server >= SPARISCE)) return <Scomparsa link={linkFilm} altre={altre.length > 0} />;

  const nuovo = fase === 'nuovo' || fase === 'dopo';
  return (
    <>
    <div className={s.notte} ref={root} data-fase={fase} data-anno={nuovo ? '2027' : '2026'}>
      <header className={s.barra}>
        <Link href="/" prefetch={false}>Vestri Cinema</Link>
        <p>Questa pagina scompare fra <Conto server={server} /></p>
      </header>

      <Viaggio nuovo={nuovo} meno={meno} fermo={fermo} primaCarta={nuovo ? '#f1a39e' : '#cff2ea'}>
        <div className={s.info}>
          <h2>Notte di Capodanno</h2>
          <p><Momento server={server} fase={fase} /></p>
          <p>Sala Niccolini, {aperta && saputo && libere < POSTI ? (libere === 1 ? 'resta una poltrona' : 'restano due poltrone') : 'tre poltrone'}.</p>
          <div data-banco="">
            {aperta ? <button type="button" className={s.prenota} onClick={apri}>Prenota</button>
              : fase === 'prima' || fase === 'film' ? <p className={s.chiuso}>{esaurito ? 'Le tre poltrone sono prese.' : 'Le prenotazioni sono chiuse.'}</p> : null}
          </div>
        </div>
      </Viaggio>
      <Film trailers={trailers} />
      <Rintocchi meno={meno} fermo={fermo} />
      <Dopo server={server} poltrone={poltrone} aperta={aperta} esaurito={esaurito} ricordo={ricordo} onPrenota={apri} altre={altre} />

      {aperta && <button type="button" className={s.pillola} data-su={banco && !prenota ? '' : undefined} tabIndex={banco ? 0 : -1} onClick={apri}><span>Stanotte alle 21:50</span><b>Prenota</b></button>}

      <Mezzanotte server={server} />
      {fase === 'sparita' && <div className={s.sipario} onAnimationEnd={() => { scrollTo(0, 0); setSvanita(true); }} aria-hidden="true" />}
    </div>
    {/* Fuori dalla pagina: il pannello è quello di tutto il sito, coi suoi caratteri, e qui prende il rosa. */}
    <div className={`cabina-tokens ${s.cassa}`}>
      <BookingDrawer isOpen={prenota} onClose={chiudi} subeventId={SPETTACOLO} movieTitle="La bola negra" choices={scelte} backdropPath={fondale} />
    </div>
    </>
  );
}

/** La riga dell'orario, che durante la notte dice a che punto è il film. */
function Momento({ server, fase }: { server: number; fase: string }) {
  const m = useOrologio(minuto, server);
  if (fase === 'dopo') return <>La proiezione è finita alle 00:29.</>;
  if (m !== null) return <>{fase === 'nuovo' ? 'Siamo nel 2027 e il film va avanti' : 'Il film è cominciato'}: minuto {m} di {DURATA}.</>;
  return <>Giovedì 31 dicembre 2026 dalle 21:50, fino alle 00:29 di venerdì 1° gennaio 2027.</>;
}
