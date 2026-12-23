'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { linkFilm } from '@/utils/linkFilm';
import type { Giorno } from './programma';
import { fotoDi, raggruppa, type Gruppo } from './gruppi';
import { useStanze, varDi } from './Luce';
import { Posti } from './Dati';
import { divieto, divietoEsteso, durata, lingua, sala, tecnica, unisci } from './metadati';
import { Film, Prenota, Show, giornoBreve, giornoDi, img, ora, prefersMotion, quando, useInView } from './shared';
import base from './Home.module.css';
import s from './FermoImmagine.module.css';

/** Quanto resta acceso un film prima che tocchi al successivo (come `corre` nel foglio di stile). */
const PASSO = 4000;
const TELEFONO = '(max-width: 860px)';

interface Riga { chiave: string; film: Film; foto: string; shows: Show[] }

/**
 * Il fermo immagine (24 dicembre 2026, scelto da Giovanni fra tre): il
 * programma resta una lista, ma ogni film ha il suo logo, e la foto di quello
 * che stai guardando si accende grande di fianco, entrando a tendina. Se non
 * si tocca niente passa da solo al film dopo; sul telefono la foto resta in
 * alto e la cambia lo scorrimento.
 *
 * La tendina sono due spostamenti opposti, della cornice e della foto: niente
 * `clip-path` e niente misure, che col processore sono fotogrammi lunghi.
 *
 * Una locandina del muro porta qui (`data-programma-film`): `scelto` è lo
 * spettacolo toccato, e la sua riga è già accesa quando ci si arriva.
 */
export default function FermoImmagine({ titolo, giorni, now, scelto }: { titolo: string; giorni: Giorno<Film>[]; now: Date; scelto: number | null }) {
  const gruppi = raggruppa(giorni);
  if (!gruppi.length) return null;
  const sale = new Set(giorni.flatMap(g => g.slots.map(x => sala(x.show))));
  // A ogni replica il film cambia foto: la seconda volta non sembra la stessa riga.
  const volte = new Map<number, number>();
  const prossimaFoto = (film: Film) => {
    const foto = fotoDi(film), n = volte.get(film.id) ?? 0;
    volte.set(film.id, n + 1);
    return foto.length ? foto[n % foto.length] : '';
  };
  const voci = gruppi.map(g => ({
    gruppo: g,
    righe: g.serie
      ? g.giorni.map((d): Riga => ({ chiave: d.dayKey, film: g.serie as Film, foto: prossimaFoto(g.serie as Film), shows: d.slots.map(x => x.show) }))
      : g.giorni[0].slots.map((x): Riga => ({ chiave: String(x.show.id), film: x.movie, foto: prossimaFoto(x.movie), shows: [x.show] })),
  }));
  return (
    <div className={s.giorni} data-luce="tutti">
      <h3 className={s.testa} data-sc-in>{titolo}</h3>
      {voci.map(({ gruppo, righe }, i) => (
        <Voce key={gruppo.chiave} gruppo={gruppo} righe={righe} now={now} aperta={i === 0} conSala={sale.size > 1} scelta={righe.findIndex(r => r.shows.some(x => x.id === scelto))} />
      ))}
    </div>
  );
}

function Voce({ gruppo, righe, now, aperta, conSala, scelta }: { gruppo: Gruppo<Film>; righe: Riga[]; now: Date; aperta: boolean; conSala: boolean; scelta: number }) {
  const { stanze } = useStanze();
  const corpo = useRef<HTMLDivElement>(null);
  const [vicino, eVicino] = useInView<HTMLDivElement>('60% 0px');
  const [acceso, setAcceso] = useState(0);
  // La foto davanti e quella che sta coprendo. Quella accesa prende posto solo quando è arrivata.
  const [scena, setScena] = useState({ sopra: -1, sotto: -1, giu: true });
  const [vista, setVista] = useState(false);
  const [usata, setUsata] = useState(false);
  // Arrivando da una locandina del muro, il film toccato è già acceso (il giorno lo apre `vaiA`).
  const [sceltaPrima, setSceltaPrima] = useState(scelta);
  if (scelta !== sceltaPrima) {
    setSceltaPrima(scelta);
    if (scelta >= 0) setAcceso(scelta);
  }
  const n = righe.length;
  const vivo = Math.min(acceso, n - 1);
  const mostra = (k: number) => setScena(c => (c.sopra === k ? c : { sopra: k, sotto: c.sopra, giu: k > c.sopra }));

  useEffect(() => {
    const el = corpo.current;
    if (!el) return;
    const inVista = new IntersectionObserver(([e]) => setVista(e.isIntersecting), { threshold: 0.15 });
    inVista.observe(el);
    // Sul telefono decide lo scorrimento: è accesa la riga a metà schermo.
    const telefono = window.matchMedia(TELEFONO);
    const aMeta = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && telefono.matches) setAcceso(Number((e.target as HTMLElement).dataset.k));
    }), { rootMargin: '-50% 0px -49% 0px' });
    el.querySelectorAll('[data-k]').forEach(r => aMeta.observe(r));
    return () => { inVista.disconnect(); aMeta.disconnect(); };
  }, [n]);

  // Da sola, un film dopo l'altro: solo in vista, solo se nessuno la sta usando.
  useEffect(() => {
    const el = corpo.current;
    if (!el || !vista || usata || n < 2 || scena.sopra !== vivo) return;
    if (!prefersMotion() || window.matchMedia(TELEFONO).matches || el.closest('[data-leggero]')) return;
    el.dataset.corre = '';
    const t = window.setTimeout(() => setAcceso((vivo + 1) % n), PASSO);
    return () => { clearTimeout(t); delete el.dataset.corre; };
  }, [vista, usata, vivo, n, scena.sopra]);

  // Tornando su una foto già arrivata il suo `onLoad` non si ripete: prende posto subito.
  if (vivo !== scena.sopra && vivo === scena.sotto) mostra(vivo);

  const { serie, giorni } = gruppo;
  const primo = giorni[0].slots[0], ultimo = giorni[giorni.length - 1].slots[giorni[giorni.length - 1].slots.length - 1];
  const spettacoli = giorni.reduce((t, g) => t + g.slots.length, 0);
  const livelli = eVicino ? [...new Set([scena.sotto, scena.sopra, vivo])].filter(k => k >= 0 && righe[k]?.foto).sort((a, b) => a - b) : [];

  return (
    <details className={s.giorno} open={aperta}>
      <summary className={s.capo}>
        <h4 className={s.nome}>{serie ? `Dal ${senzaGiorno(primo.show.date, now)} al ${senzaGiorno(ultimo.show.date, now)}` : giornoDi(primo.show.date, now)}</h4>
        <span className={s.conto}>
          {serie ? `${serie.title}, ${spettacoli} spettacoli`
            : n === 1 ? `Un film alle ${ora(primo.show)}` : `${n} film, dalle ${ora(primo.show)} alle ${ora(ultimo.show)}`}
        </span>
        <span className={s.miniature} aria-hidden>
          {righe.slice(0, 6).map(r => (
            <span key={r.chiave} className={s.miniatura}>{r.foto && <Image src={img(r.foto, 'w185')} alt="" fill sizes="64px" />}</span>
          ))}
        </span>
        <ChevronDown className={s.freccia} size={20} strokeWidth={2} aria-hidden />
      </summary>

      <div ref={corpo} className={s.corpo} onPointerLeave={() => setUsata(false)}
        onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setUsata(false); }}>
        <div ref={vicino} className={s.schermo} aria-hidden>
          {livelli.map(k => (
            <div key={righe[k].chiave} className={s.tela} data-giu={scena.giu ? '' : undefined}
              data-posto={k === scena.sopra ? (scena.sotto < 0 ? 'prima' : 'sopra') : k === scena.sotto ? 'sotto' : 'attesa'}>
              <Image src={img(righe[k].foto, 'w1280')} alt="" fill sizes="(max-width: 860px) 100vw, 66vw" loading="eager"
                onLoad={() => { if (k === vivo) mostra(k); }} />
            </div>
          ))}
          <div className={s.velo} />
        </div>

        <div className={s.lista}>
          {serie && (
            <div className={s.serie} data-programma-film={serie.id} style={varDi(stanze[serie.id])}>
              <h5 className={s.titolo}><Logo film={serie} area={16000} alto={96} largo={340} /></h5>
              <Dati film={serie} show={primo.show} conSala={conSala} />
            </div>
          )}
          <ul className={s.righe}>
            {righe.map((r, k) => (
              <li key={r.chiave} className={s.riga} data-k={k} data-programma-film={serie ? undefined : r.film.id} data-acceso={k === vivo ? '' : undefined} data-serie={serie ? '' : undefined}
                style={varDi(stanze[r.film.id])}
                onPointerEnter={e => { if (e.pointerType === 'mouse') { setUsata(true); setAcceso(k); } }}
                onFocus={() => { setUsata(true); setAcceso(k); }}>
                {serie ? (
                  <>
                    <span className={s.data}>{giornoBreve(r.shows[0].date, now)}</span>
                    <span className={s.orari}>
                      {r.shows.map(x => x.isSoldOut
                        ? <span key={x.id} className={s.finito}>{ora(x)} <Posti show={x} /></span>
                        : (
                          <Link key={x.id} href={linkFilm(r.film, x.id)} prefetch={false} className={s.orario} aria-label={`Prenota ${r.film.title}, ${quando(x, now).toLowerCase()}`}>
                            {ora(x)}
                          </Link>
                        ))}
                    </span>
                  </>
                ) : (
                  <>
                    <time className={s.data} dateTime={r.shows[0].date}>{ora(r.shows[0])}</time>
                    <div className={s.film}>
                      <h5 className={s.titolo}><Logo film={r.film} area={7600} alto={52} largo={260} /></h5>
                      <Dati film={r.film} show={r.shows[0]} conSala={conSala} />
                    </div>
                    <span className={s.prenota}>
                      {!r.shows[0].isSoldOut && <Posti show={r.shows[0]} />}
                      <Prenota show={r.shows[0]} film={r.film} now={now} variante="link" />
                    </span>
                  </>
                )}
                <i className={s.tempo} aria-hidden />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </details>
  );
}

/**
 * Il logo nella lingua giusta, quello dei titoli di coda (services/logoFilm.ts).
 * Uno largo e uno alto pesano uguale: si pareggia l'area, non l'altezza. Se il
 * logo dice il film con un altro nome, accanto c'è il titolo in sala.
 */
function Logo({ film, area, alto, largo }: { film: Film; area: number; alto: number; largo: number }) {
  const l = film.logoSala;
  if (!l) return <>{film.title}</>;
  const w = Math.round(Math.min(Math.sqrt(area * l.forma), alto * l.forma, largo));
  return (
    <span className={s.marchio}>
      {/* eslint-disable-next-line @next/next/no-img-element -- lo prepara già il sito, della misura giusta */}
      <img className={s.logo} style={{ width: w, aspectRatio: l.forma } as CSSProperties} src={`/api/film/logo/${l.file}?w=480`} alt={film.title} loading="lazy" decoding="async" />
      {l.altroNome && <span className={s.inSala}>{film.title}</span>}
    </span>
  );
}

/** Lo stesso cartellino della home, in una riga. La sala solo se cambia da uno spettacolo all'altro. */
function Dati({ film, show, conSala }: { film: Film; show: Show; conSala: boolean }) {
  const vietato = divieto(film);
  return (
    <p className={s.dati}>
      {unisci([film.director, durata(film.runtime).replace(/ /g, '\u00a0'), lingua(show), ...tecnica(show), conSala && sala(show)])}
      {vietato && <> · <abbr className={base.divieto} title={divietoEsteso(film)}>{vietato}</abbr></>}
    </p>
  );
}

/** "21 gennaio": la data senza il giorno della settimana. */
const senzaGiorno = (date: string, now: Date) => {
  const g = giornoDi(date, now);
  return /\d/.test(g) ? g.replace(/^\S+\s+/, '') : g.toLowerCase();
};
