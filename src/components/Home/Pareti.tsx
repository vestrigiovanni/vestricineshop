'use client';

import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { useTrailer } from '@/context/TrailerContext';
import { trailerOf, type Slot } from './programma';
import type { Foto, Parete as Dati, Volto } from './parete';
import { useStanze, varDi } from './Luce';
import { Posti } from './Dati';
import { cartellino, divietoEsteso, premi, type Premio } from './metadati';
import { Film, FilmLogo, Prenota, giornoDi, img, prefersMotion, quando } from './shared';
import base from './Home.module.css';
import s from './Pareti.module.css';

/**
 * Atto 6, più avanti: dentro la foto (24 dicembre 2026, scelta da Giovanni fra
 * nove prove: "arricchiscile a più non posso"). Un film riempie lo schermo con
 * una sua foto e il logo; scorrendo la foto si allontana, e si scopre che era
 * al centro di una parete piena: locandina, volti, scene, premi, la scheda con
 * Prenota, e il trailer che parte dove c'era la foto. Una delle foto della
 * parete è già il film dopo: ci si entra, e ricomincia.
 *
 * Lo scorrimento è quello del browser: la parete sta ferma (`position:
 * sticky`) e qui si muove solo la camera, con `transform` e `opacity`. Una
 * parete per volta è visibile, le altre non si disegnano.
 *
 * Sul telefono niente camera ("potrebbe fare un po' di confusione", Giovanni,
 * 24 dicembre 2026): le stesse pareti stanno una sotto l'altra, una pagina per
 * film, con la foto, il logo, la scheda, i volti e i premi. Lo fa il foglio di
 * stile; qui la camera semplicemente non parte.
 *
 * Quali film hanno la parete lo decide `parete.ts`; gli altri si trovano nel
 * programma. Se TMDB non dà niente resta la galleria (`Lontani.tsx`).
 */

/** Fin qui è un telefono, come nel foglio di stile. */
const TELEFONO = '(max-width: 860px)';
/** Quanto si scorre per una parete, in altezze di schermo. */
const CORSA = 3.3;
/** Dopo l'ultima parete non c'è una porta da attraversare: si finisce un po' prima. */
const AVANZO = 0.12;
/** Di quanto scivola ogni colonna, in altezze di schermo: le più lontane più svelte. */
const SCIVOLA = [-0.16, 0.075, 0, -0.075, 0.16];
/** YouTube, appena il video parte, ci scrive sopra titolo e tasti: spariscono dopo tre secondi e mezzo. */
const TASTI = 3800;

const stringi = (v: number) => Math.min(1, Math.max(0, v));
const dolce = (t: number) => t * t * t * (t * (6 * t - 15) + 10);

export default function Pareti({ slots, pareti, now }: { slots: Slot<Film>[]; pareti: Dati[]; now: Date }) {
  const root = useRef<HTMLElement>(null);
  const { stanze } = useStanze();
  // Le foto di una parete si chiedono mentre si guarda quella di due prima: non tutte insieme.
  const [pronte, setPronte] = useState(2);
  const film = pareti.flatMap(p => { const slot = slots.find(x => x.movie.id === p.id); return slot ? [{ slot, parete: p }] : []; });
  const n = film.length;
  useCamera(root, n, setPronte);
  const primo = giornoDi(slots[0].show.date, now).toLowerCase(), ultimo = giornoDi(slots[slots.length - 1].show.date, now).toLowerCase();
  return (
    <section ref={root} data-atto="lontani" data-luce={film[0].slot.movie.id} aria-labelledby="lontani-titolo">
      <div className={s.corsa} style={{ height: `${n * CORSA * 100}vh` }}>
        <div className={s.palco} data-palco>
          {film.map(({ slot, parete }, i) => (
            <Parete key={parete.id} slot={slot} dati={parete} now={now} prima={i === 0} conFoto={i < pronte} accento={varDi(stanze[parete.id])}
              dopo={film[i + 1] && { titolo: film[i + 1].slot.movie.title, foto: film[i + 1].parete.foto[0] }}>
              {i === 0 && (
                <header className={s.capo}>
                  <h2 id="lontani-titolo" className={base.attoTitolo}>Più avanti.</h2>
                  <p>{slots.length === 1 ? 'Un film' : `${slots.length} film`}{primo === ultimo ? '' : `, da ${primo} a ${ultimo}`}.</p>
                </header>
              )}
            </Parete>
          ))}
        </div>
      </div>
    </section>
  );
}

// ─── Una parete ───────────────────────────────────────────────────────────

interface PropsParete {
  slot: Slot<Film>; dati: Dati; now: Date; prima: boolean; conFoto: boolean;
  accento?: CSSProperties; dopo?: { titolo: string; foto: Foto }; children?: React.ReactNode;
}

function Parete({ slot, dati, now, prima, conFoto, accento, dopo, children }: PropsParete) {
  const { movie: film, show } = slot;
  const { openTrailer } = useTrailer();
  const { foto, volti } = dati;
  const c = cartellino(film, show, now);
  const parole = (film.tagline || '').trim().split(/\s+/).filter(Boolean);
  const trailer = trailerOf(film);
  const lista = premi(film, 3);
  // Le foto girano: se sono poche tornano, ma mai due uguali vicine.
  const f = (k: number) => foto[1 + (k % (foto.length - 1))];
  const scena = (k: number, classe = '') => <Quadro foto={f(k)} pronto={conFoto} classe={classe} />;
  const coppia = (a: number, b: number) => <Volti volti={[volti[a], volti[b]].filter(Boolean)} pronto={conFoto} />;
  return (
    <article className={s.parete} data-parete data-trailer={trailer} data-film={film.id} data-film-ancora={film.id} data-visibile={prima ? '' : undefined} aria-label={film.title}
      style={{ ...accento, '--campo': dati.colori.campo, '--uno': dati.colori.uno, '--zoom': dati.ingrandisci } as CSSProperties}>
      <div className={s.piano} data-piano>
        <div className={`${s.colonna} ${s.fuoriSx}`} data-colonna>{scena(5)}{scena(3)}{scena(1)}</div>
        <div className={`${s.colonna} ${s.sx}`} data-colonna>
          {coppia(4, volti[5] ? 5 : 0)}
          <div className={`${s.quadro} ${s.locandina}`}>{conFoto && <Image src={img(film.poster_path, 'w500')} alt="" fill sizes="(max-width: 860px) 45vw, 21vw" />}</div>
          {scena(2)}
          {coppia(0, 1)}
        </div>
        <div className={`${s.colonna} ${s.mezzo}`} data-colonna>
          {scena(4, s.senzaTelefono)}
          <div className={`${s.quadro} ${s.centro}`} data-centro>
            {conFoto && <Image src={img(foto[0].path, 'w1280')} alt="" fill sizes="100vw" style={{ objectPosition: `${foto[0].x}% 50%` }} />}
            <div className={s.video} data-video />
          </div>
          <div className={`${s.quadro} ${s.scheda}`} data-scheda>
            <h3 className={s.marchio}>{conFoto && <FilmLogo film={film} className={s.logo} sizes="(max-width: 860px) 64vw, 19vw" />}</h3>
            <div className={s.testo}>
              {parole.length > 0 && (
                <p className={s.motto} data-motto data-lungo={parole.length > 16 ? '' : undefined} style={{ '--n': parole.length } as CSSProperties}>
                  {parole.map((p, i) => <Fragment key={i}>{i > 0 && ' '}<span style={{ '--i': i } as CSSProperties}>{p}</span></Fragment>)}
                </p>
              )}
              <p className={s.quando}><time dateTime={show.date}>{quando(show, now)}</time></p>
              <p className={s.crediti}>{c.film}{c.divieto && <> <abbr className={base.divieto} title={divietoEsteso(film)}>{c.divieto}</abbr></>}</p>
              <div className={s.azioni}>
                <Prenota show={show} film={film} now={now} />
                {!show.isSoldOut && <Posti show={show} />}
                {trailer && <button type="button" className={s.audio} onClick={() => openTrailer(trailer)}><Play size={14} fill="currentColor" strokeWidth={0} aria-hidden /><span className={s.senzaTelefono}>Guarda con l&apos;audio</span><span className={s.soloTelefono}>Guarda il trailer</span></button>}
              </div>
            </div>
          </div>
          <div className={s.soloTelefono}><Volti volti={volti.slice(0, 3)} pronto={conFoto} /></div>
          {lista.length > 0 && <div className={s.soloTelefono}><Medagliere premi={lista} /></div>}
          {scena(0, s.senzaTelefono)}
        </div>
        <div className={`${s.colonna} ${s.dx}`} data-colonna>
          {coppia(2, 3)}
          {scena(0)}
          {lista.length > 0 ? <Medagliere premi={lista} /> : scena(4)}
          {dopo ? (
            <div className={`${s.quadro} ${s.porta}`} data-porta>
              {conFoto && <Image src={img(dopo.foto.path, 'w1280')} alt="" fill sizes="100vw" style={{ objectPosition: `${dopo.foto.x}% 50%` }} />}
              <span className={s.poi} data-poi>Poi, {dopo.titolo}</span>
            </div>
          ) : scena(3)}
          {scena(5)}
        </div>
        <div className={`${s.colonna} ${s.fuoriDx}`} data-colonna>{scena(1)}{scena(4)}{scena(2)}</div>
      </div>
      <div className={s.entrata} data-entrata aria-hidden={prima ? undefined : true}>
        {children}
        {conFoto && <div className={s.insegna}><FilmLogo film={film} className={s.logo} sizes="(max-width: 860px) 80vw, 62vw" taglia="original" /></div>}
      </div>
    </article>
  );
}

function Quadro({ foto, pronto, classe }: { foto: Foto; pronto: boolean; classe: string }) {
  return (
    <div className={`${s.quadro} ${classe}`}>
      {pronto && <Image src={img(foto.path, 'w780')} alt="" fill sizes="(max-width: 860px) 92vw, 46vw" style={{ objectPosition: `${foto.x}% 50%` }} />}
    </div>
  );
}

function Volti({ volti, pronto }: { volti: Volto[]; pronto: boolean }) {
  return (
    <ul className={s.volti} style={{ '--quanti': volti.length } as CSSProperties}>
      {volti.map(v => (
        <li key={v.nome}>
          {pronto && <Image src={img(v.foto, 'w342')} alt="" fill sizes="(max-width: 860px) 30vw, 11vw" />}
          <span><strong data-lungo={v.nome.split(/[\s-]/).some(x => x.length > 13) ? '' : undefined}>{v.nome}</strong>{v.ruolo}</span>
        </li>
      ))}
    </ul>
  );
}

function Medagliere({ premi: lista }: { premi: Premio[] }) {
  return (
    <ul className={`${s.quadro} ${s.premi}`} aria-label="Premi e festival">
      {lista.map(p => (
        <li key={p.chiave} data-vinto={p.vinto ? '' : undefined}>
          <Image src={p.festival.logo} alt="" width={48} height={48} />
          <span><strong>{p.titolo}</strong>{p.dove}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── La camera ────────────────────────────────────────────────────────────

interface Punto { x: number; y: number; w: number; h: number }

/** Sullo schermo grande la camera, sul telefono la fila; girando il telefono si può passare dall'una all'altra. */
function useCamera(root: React.RefObject<HTMLElement | null>, n: number, setPronte: Pronte) {
  useEffect(() => {
    const sezione = root.current, palco = sezione?.querySelector<HTMLElement>('[data-palco]');
    if (!sezione || !palco) return;
    const telefono = window.matchMedia(TELEFONO);
    const parti = () => (telefono.matches ? fila(sezione, setPronte) : camera(sezione, palco, n, setPronte));
    let ferma = parti();
    const cambia = () => { ferma(); ferma = parti(); };
    telefono.addEventListener('change', cambia);
    return () => { telefono.removeEventListener('change', cambia); ferma(); };
  }, [root, n, setPronte]);
}

type Pronte = (f: (v: number) => number) => void;

/** Sul telefono: si preparano le foto dei film in arrivo, e la stanza prende la luce di quello a metà schermo. */
function fila(sezione: HTMLElement, setPronte: Pronte) {
  const pareti = [...sezione.querySelectorAll<HTMLElement>('[data-parete]')];
  const arriva = new IntersectionObserver(voci => {
    for (const v of voci) if (v.isIntersecting) setPronte(p => Math.max(p, pareti.indexOf(v.target as HTMLElement) + 1));
  }, { rootMargin: '150% 0px' });
  const aMeta = new IntersectionObserver(voci => {
    for (const v of voci) if (v.isIntersecting) sezione.dataset.luce = (v.target as HTMLElement).dataset.film;
  }, { rootMargin: '-50% 0px -49% 0px' });
  for (const p of pareti) { arriva.observe(p); aMeta.observe(p); }
  return () => { arriva.disconnect(); aMeta.disconnect(); };
}

/**
 * La camera: dallo scorrimento della pagina a dove si guarda. Scrive gli stili
 * a mano, senza passare da React: sono decine di scritture al secondo. Le
 * misure si prendono una volta, e di nuovo quando la pagina cambia altezza.
 */
function camera(sezione: HTMLElement, palco: HTMLElement, n: number, setPronte: Pronte) {
  const mosso = prefersMotion();
  const uno = <T extends HTMLElement>(el: HTMLElement, cosa: string) => el.querySelector<T>(`[data-${cosa}]`);
  const pareti = [...sezione.querySelectorAll<HTMLElement>('[data-parete]')].map(el => ({
    el, piano: uno(el, 'piano')!, centro: uno(el, 'centro')!, porta: uno(el, 'porta'), poi: uno(el, 'poi'),
    scheda: uno(el, 'scheda')!, motto: uno(el, 'motto'), entrata: uno(el, 'entrata')!, video: uno(el, 'video')!,
    colonne: [...el.querySelectorAll<HTMLElement>('[data-colonna]')],
    c: null as Punto | null, p: null as Punto | null, zoomC: 1, zoomP: 1,
  }));
  const video = trailerDellaParete();
  let W = 1, H = 1, cima = 0, passo = 1, raf = 0, m = 0, viva = -1, prima = 0, vicina = false;

  /** Il centro di un pezzo rispetto al centro dello schermo, senza le trasformazioni. */
  const punto = (el: HTMLElement, piano: HTMLElement): Punto => {
    let x = el.offsetWidth / 2 - W / 2, y = el.offsetHeight / 2 - H / 2;
    for (let e: HTMLElement | null = el; e && e !== piano; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop; }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };
  const pieno = (p: Punto) => Math.max(W / p.w, H / p.h) * 1.01;
  const misura = () => {
    W = palco.clientWidth; H = palco.clientHeight;
    cima = sezione.getBoundingClientRect().top + scrollY;
    passo = (palco.parentElement!.offsetHeight - H) / (n - AVANZO);
    for (const x of pareti) {
      x.c = punto(x.centro, x.piano); x.zoomC = pieno(x.c);
      if (x.porta) { x.p = punto(x.porta, x.piano); x.zoomP = pieno(x.p); }
    }
    chiedi();
  };

  const disegna = (t: number) => {
    raf = 0;
    const meta = Math.min(n - AVANZO, Math.max(0, (scrollY - cima) / passo));
    const dt = Math.min(200, t - prima || 16);
    prima = t;
    // La camera insegue lo scorrimento: la rotella del mouse va a scalini, lei no. Un salto lungo non si insegue.
    m = !mosso || Math.abs(meta - m) > 1.2 ? meta : m + (meta - m) * (1 - Math.exp(-dt / 110));
    if (Math.abs(meta - m) < 0.0004) m = meta;
    const i = Math.min(n - 1, Math.floor(m)), q = m - i, x = pareti[i];
    if (!x.c) return;
    if (i !== viva) {
      viva = i;
      pareti.forEach((y, k) => y.el.toggleAttribute('data-visibile', k === i));
      sezione.dataset.luce = x.el.dataset.film;
      setPronte(v => Math.max(v, i + 2));
    }
    // Fino a 0,08 la foto piena col logo; a 0,4 la parete è aperta; da 0,72 si entra nella porta.
    const apre = mosso ? dolce(stringi((q - 0.08) / 0.32)) : 1;
    const entra = mosso && x.p ? dolce(stringi((q - 0.72) / 0.28)) : 0;
    const deriva = mosso ? stringi((q - 0.1) / 0.85) - 0.45 : 0;
    let z = 1, cx = 0, cy = 0;
    if (entra > 0 && x.p) {
      z = Math.pow(x.zoomP, entra);
      const g = 1 - (1 - (z - 1) / (x.zoomP - 1)) / z;
      cx = x.p.x * g; cy = (x.p.y + SCIVOLA[3] * deriva * H) * g;
    } else if (apre < 1) {
      z = Math.pow(x.zoomC, 1 - apre);
      const g = x.zoomC > 1.001 ? ((z - 1) / z) * (x.zoomC / (x.zoomC - 1)) : 0;
      cx = x.c.x * g; cy = x.c.y * g;
    }
    x.piano.style.transform = `translate3d(${(-cx * z).toFixed(1)}px,${(-cy * z).toFixed(1)}px,0) scale(${z.toFixed(4)})`;
    for (let k = 0; k < x.colonne.length; k++) x.colonne[k].style.transform = `translate3d(0,${(SCIVOLA[k] * deriva * H).toFixed(1)}px,0)`;
    // Il logo in grande: sul primo film c'è già arrivando, sugli altri si accende appena si è entrati.
    const esce = stringi(1 - (q - 0.07) / 0.13);
    const logo = mosso ? (i ? Math.min(esce, stringi(q / 0.035)) : esce) : !i && q < 0.12 ? 1 : 0;
    x.entrata.style.opacity = logo.toFixed(3);
    x.entrata.style.transform = mosso ? `scale(${(1 + (1 - esce) * 0.18).toFixed(3)})` : '';
    x.scheda.style.opacity = stringi((apre - 0.45) / 0.35).toFixed(3);
    // Una scheda che non si vede non si tocca.
    x.scheda.style.pointerEvents = apre > 0.6 && entra < 0.3 ? '' : 'none';
    if (x.poi) x.poi.style.opacity = (1 - stringi((q - 0.72) / 0.08)).toFixed(3);
    if (x.motto) x.motto.style.setProperty('--q', mosso ? stringi((q - 0.3) / 0.2).toFixed(3) : '1');
    if (vicina && mosso && apre > 0.98 && entra < 0.02) {
      video.accendi(x.video, x.el.dataset.trailer || '');
      setPronte(v => Math.max(v, i + 3));
    } else video.spegni();
    if (m !== meta) chiedi();
  };
  const chiedi = () => {
    if (raf) return;
    // Dopo una pausa il primo passo riparte da adesso, non da quando ci si era fermati.
    if (performance.now() - prima > 200) prima = performance.now() - 16;
    raf = requestAnimationFrame(disegna);
  };

  const io = new IntersectionObserver(voci => {
    vicina = voci[voci.length - 1].isIntersecting;
    if (vicina) { misura(); addEventListener('scroll', chiedi, { passive: true }); }
    else { removeEventListener('scroll', chiedi); video.spegni(); chiedi(); }
  }, { rootMargin: '30% 0px' });
  io.observe(sezione);
  // La pagina sopra può cambiare altezza (un giorno che si apre, un'immagine che arriva), e il telefono può girarsi.
  let attesa = 0;
  const ro = new ResizeObserver(() => { clearTimeout(attesa); attesa = window.setTimeout(misura, 60); });
  ro.observe(document.documentElement);
  ro.observe(palco);
  misura();
  return () => {
    io.disconnect(); ro.disconnect(); clearTimeout(attesa); cancelAnimationFrame(raf);
    removeEventListener('scroll', chiedi);
    video.chiudi();
  };
}

/**
 * Il trailer della parete: uno solo alla volta, muto. L'iframe si monta quando
 * ci si ferma davanti alla parete e se ne va quando si riparte: due video che
 * vanno insieme, col processore, sono una pagina a scatti.
 */
function trailerDellaParete() {
  let ora: { posto: HTMLElement; iframe: HTMLIFrameElement; via: number } | null = null;
  const spegni = () => {
    if (!ora) return;
    const { posto, iframe, via } = ora;
    ora = null;
    clearTimeout(via);
    posto.removeAttribute('data-va');
    window.setTimeout(() => iframe.remove(), 700);
  };
  const accendi = (posto: HTMLElement, chiave: string) => {
    if (ora?.posto === posto || !chiave) return;
    spegni();
    const iframe = document.createElement('iframe');
    iframe.src = `https://www.youtube-nocookie.com/embed/${chiave}?autoplay=1&mute=1&controls=0&loop=1&playlist=${chiave}&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&disablekb=1&enablejsapi=1&start=8`;
    iframe.allow = 'autoplay; encrypted-media';
    iframe.tabIndex = -1;
    iframe.title = 'Trailer, senza audio';
    iframe.onload = () => iframe.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: chiave }), '*');
    posto.append(iframe);
    ora = { posto, iframe, via: 0 };
  };
  // La foto resta finché il video non va davvero: se non parte si vede lei, non il nero.
  const ascolta = (e: MessageEvent) => {
    if (!ora || ora.via || e.source !== ora.iframe.contentWindow || typeof e.data !== 'string') return;
    try {
      if (JSON.parse(e.data).info?.playerState !== 1) return;
      const { posto, iframe } = ora;
      // I sottotitoli che YouTube accende da solo starebbero sopra al video, tagliati.
      iframe.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: ['captions'] }), '*');
      ora.via = window.setTimeout(() => posto.setAttribute('data-va', ''), TASTI);
    } catch { /* messaggi d'altro tipo */ }
  };
  addEventListener('message', ascolta);
  return { accendi, spegni, chiudi: () => { removeEventListener('message', ascolta); spegni(); } };
}
