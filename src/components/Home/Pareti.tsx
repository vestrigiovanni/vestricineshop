'use client';

import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { useTrailer } from '@/context/TrailerContext';
import { trailersOf, type Slot } from './programma';
import type { Foto, Parete as Dati, Volto } from './parete';
import { useStanze, varDi } from './Luce';
import { Posti } from './Dati';
import { cartellino, divietoEsteso, premi, type Premio } from './metadati';
import { PERMESSI, indirizzo, proiettore, type Proiettore } from '../Video/proiettore';
import { Film, FilmLogo, Prenota, giornoDi, img, prefersMotion, quando } from './shared';
import base from './Home.module.css';
import s from './Pareti.module.css';

/**
 * Atto 6, più avanti: dentro la foto (24 dicembre 2026, scelta da Giovanni fra
 * nove prove: "arricchiscile a più non posso"). Un film riempie lo schermo con
 * una sua foto e il logo; scorrendo la foto si allontana, e si scopre che era
 * al centro di una parete piena: locandina, volti, scene, premi, la scheda con
 * Prenota, e il trailer che si accende sopra alla foto. Una delle foto della
 * parete è già il film dopo: ci si entra, e ricomincia.
 *
 * Lo scorrimento è quello del browser: la parete sta ferma (`position:
 * sticky`) e qui si muove solo la camera, con `transform` e `opacity`. Una
 * parete per volta è visibile, le altre non si disegnano.
 *
 * Sul telefono niente camera ("potrebbe fare un po' di confusione", Giovanni,
 * 24 dicembre 2026): le stesse pareti stanno una sotto l'altra, una pagina per
 * film, con la foto, il logo, la scheda, i volti e i premi. Lo fa il foglio di
 * stile; qui la camera semplicemente non parte. Il trailer invece si accende
 * sulla foto come sul computer (Giovanni, 25 dicembre 2026).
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
/** Da qui in poi si va verso il film dopo: il suo trailer torna grande e nitido. Tornando indietro vale al contrario. */
const PREPARA = 0.3;
/** Sul telefono: quanta foto si deve vedere perché si accenda. */
const ACCENDE = 0.35;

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
  const trailers = trailersOf(film);
  const lista = premi(film, 3);
  // Le foto girano: se sono poche tornano, ma mai due uguali vicine.
  const f = (k: number) => foto[1 + (k % (foto.length - 1))];
  const scena = (k: number, classe = '') => <Quadro foto={f(k)} pronto={conFoto} classe={classe} />;
  const coppia = (a: number, b: number) => <Volti volti={[volti[a], volti[b]].filter(Boolean)} pronto={conFoto} />;
  return (
    <article className={s.parete} data-parete data-film={film.id} data-film-ancora={film.id} data-visibile={prima ? '' : undefined} aria-label={film.title}
      style={{ ...accento, '--campo': dati.colori.campo, '--uno': dati.colori.uno } as CSSProperties}>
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
            {/* Subito, non quando si arriva: è quello che si vede finché il trailer non si accende, e con la rete lenta la parete restava vuota. */}
            <Image src={img(foto[0].path, 'w1280')} alt="" fill sizes="100vw" loading="eager" fetchPriority="low" style={{ objectPosition: `${foto[0].x}% 50%` }} />
            <div className={s.video} data-video data-trailer={trailers.join(' ')} data-zoom={dati.ingrandisci.join(' ')} />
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
                {trailers.length > 0 && <button type="button" className={s.audio} onClick={() => openTrailer({ chiavi: trailers, titolo: film.title, foto: img(foto[0].path, 'w1280') })}><Play size={14} fill="currentColor" strokeWidth={0} aria-hidden /><span className={s.senzaTelefono}>Guarda con l&apos;audio</span><span className={s.soloTelefono}>Guarda il trailer</span></button>}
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

/** Sul telefono: si preparano le foto dei film in arrivo, la stanza prende la luce di quello a metà schermo, e la foto che si ha davanti si accende. */
function fila(sezione: HTMLElement, setPronte: Pronte) {
  const pareti = [...sezione.querySelectorAll<HTMLElement>('[data-parete]')];
  const arriva = new IntersectionObserver(voci => {
    for (const v of voci) if (v.isIntersecting) setPronte(p => Math.max(p, pareti.indexOf(v.target as HTMLElement) + 1));
  }, { rootMargin: '150% 0px' });
  const aMeta = new IntersectionObserver(voci => {
    for (const v of voci) if (v.isIntersecting) sezione.dataset.luce = (v.target as HTMLElement).dataset.film;
  }, { rootMargin: '-50% 0px -49% 0px' });
  for (const p of pareti) { arriva.observe(p); aMeta.observe(p); }

  const foto = pareti.map(p => p.querySelector<HTMLElement>('[data-centro]')!);
  const posti = pareti.map(p => p.querySelector<HTMLElement>('[data-video]')!);
  // Al telefono memoria e rete sono poche: si tengono pronti i due film dopo e quello appena passato.
  const schermi = prefersMotion() ? schermiDellePareti(posti, 1, 2) : null;
  const quanto = foto.map(() => 0);
  const siVede = new IntersectionObserver(voci => {
    for (const v of voci) quanto[foto.indexOf(v.target as HTMLElement)] = v.intersectionRatio;
    const max = Math.max(...quanto), i = quanto.indexOf(max);
    // Il prossimo resta piccolo: in alta qualità ruberebbe la rete a quello che si guarda.
    schermi?.guarda(max ? posti[i] : null, null, max >= ACCENDE);
  }, { threshold: [0, ACCENDE, 0.6, 0.9] });
  if (schermi) for (const f of foto) siVede.observe(f);
  return () => { arriva.disconnect(); aMeta.disconnect(); siVede.disconnect(); schermi?.chiudi(); };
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
  // Con meno movimento niente video: restano le foto, e il trailer si apre col suo tasto.
  const schermi = mosso ? schermiDellePareti(pareti.map(x => x.video)) : null;
  let W = 1, H = 1, cima = 0, passo = 1, raf = 0, m = 0, viva = -1, prima = 0, vicina = false, verso = 1, davanti = 0;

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
    if (vicina) {
      // Da che parte si va: qualche tacca di rotella all'indietro non conta.
      if (Math.abs(m - davanti) > 0.06) { verso = m > davanti ? 1 : -1; davanti = m; }
      const poi = (verso > 0 ? q > PREPARA : q < 1 - PREPARA) ? pareti[i + verso] : undefined;
      // Il primo schermo si accende quando è a metà della finestra: prima non si vedrebbe la dissolvenza.
      schermi?.guarda(x.video, poi?.video ?? null, scrollY + H * 0.5 > cima);
      if (apre > 0.98) setPronte(v => Math.max(v, i + 3));
    } else schermi?.guarda(null, null, false);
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
    else { removeEventListener('scroll', chiedi); chiedi(); }
  }, { rootMargin: '60% 0px' });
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
    schermi?.chiudi();
  };
}

// ─── Gli schermi ──────────────────────────────────────────────────────────

/** Da che secondo cominciano i trailer: prima ci sono le sigle. */
const INIZIO = 8;
/** Quanto si taglia in fondo: lì YouTube mette i video suggeriti. */
const CODA = 9;
/** Quanto ci mette uno schermo a spegnersi, prima di togliere il video (Pareti.module.css). */
const SPEGNE = 700;
/** Quanto si aspetta un trailer lento prima di far partire anche il prossimo (millisecondi). */
const PAZIENZA = 6000;
/** Se la pagina non finisce di caricarsi, dopo tanto i trailer partono lo stesso. */
const COMUNQUE = 1200;

interface Schermo { iframe: HTMLIFrameElement; lettore: Proiettore; pulito: boolean }

/**
 * Gli schermi delle pareti (24 dicembre 2026, Giovanni: "schermi che si
 * accendono in dissolvenza, come ad un museo"). I trailer partono tutti appena
 * si apre la home, uno dopo l'altro, al buio: quando ci si arriva YouTube ha già
 * tolto le sue scritte e lo schermo si accende subito, sopra alla foto. La foto
 * resta sotto, per chi scorre più in fretta della rete.
 *
 * Finché non li si guarda vanno piccoli e al rallentatore, così in quattro non
 * pesano; quello davanti e quello che sta per arrivare tornano grandi.
 */
function schermiDellePareti(posti: HTMLElement[], indietro = posti.length, oltre = posti.length) {
  const accesi = new Map<HTMLElement, Schermo>(), persi = new Set<HTMLElement>();
  let guardato: HTMLElement | null = null, prossimo: HTMLElement | null = null, luce = false, attesa = 0, scorta = 0, partiti = false, qui = 0;
  const distanza = (p: HTMLElement) => Math.abs(posti.indexOf(p) - qui);
  const serve = (p: HTMLElement) => { const d = posti.indexOf(p) - qui; return d >= -indietro && d <= oltre; };

  const mostra = () => {
    for (const [posto, x] of accesi) {
      posto.toggleAttribute('data-va', luce && posto === guardato && x.pulito);
      posto.toggleAttribute('data-grande', posto === guardato || posto === prossimo);
      x.lettore.piano(posto !== guardato);
    }
  };
  /** Il prossimo da far partire: prima quelli vicini a dove si è. */
  const avanti = () => {
    clearTimeout(attesa);
    const posto = posti.filter(p => !accesi.has(p) && !persi.has(p) && serve(p)).sort((a, b) => distanza(a) - distanza(b))[0];
    if (!posto || !partiti) return;
    monta(posto);
    // Il prossimo parte quando questo sta andando; se la rete è lenta non lo si aspetta per sempre.
    attesa = window.setTimeout(avanti, PAZIENZA);
  };
  const monta = (posto: HTMLElement, quale = 0, volta = 0) => {
    const chiave = (posto.dataset.trailer || '').split(' ')[quale];
    if (!chiave) { persi.add(posto); avanti(); return; }
    const iframe = document.createElement('iframe');
    iframe.src = indirizzo(chiave, INIZIO);
    iframe.allow = PERMESSI;
    iframe.tabIndex = -1;
    iframe.title = 'Trailer, senza audio';
    // Ogni trailer ha le sue bande nere.
    posto.style.setProperty('--zoom', (posto.dataset.zoom || '').split(' ')[quale] || '1.03');
    posto.append(iframe);
    const x: Schermo = {
      iframe, pulito: false,
      lettore: proiettore(iframe, {
        inizio: INIZIO, coda: CODA, giro: true,
        suAcceso: su => { x.pulito = su; mostra(); },
        suVa: avanti,
        // Uno che fuori da YouTube non si vede lascia il posto al prossimo; uno che si pianta riprova una volta.
        suGuasto: perche => {
          smonta(posto);
          if (perche === 'piantato' && !volta) monta(posto, quale, 1); else monta(posto, quale + 1);
        },
      }),
    };
    accesi.set(posto, x);
    mostra();
  };
  const smonta = (posto: HTMLElement) => {
    const x = accesi.get(posto);
    if (!x) return;
    accesi.delete(posto);
    x.lettore.chiudi();
    posto.removeAttribute('data-va');
    window.setTimeout(() => x.iframe.remove(), SPEGNE);
  };

  // Appena la pagina ha finito di caricarsi: la prima cosa che si vede arriva prima. Ma se
  // un'immagine lenta tiene in sospeso il caricamento, i trailer non restano ad aspettarla.
  const parti = () => { clearTimeout(scorta); if (!partiti) { partiti = true; avanti(); } };
  if (document.readyState === 'complete') parti();
  else { addEventListener('load', parti, { once: true }); scorta = window.setTimeout(parti, COMUNQUE); }

  return {
    /** Lo schermo che si ha davanti, quello che sta per arrivare, e se si è già abbastanza vicini da accenderlo. */
    guarda: (davanti: HTMLElement | null, poi: HTMLElement | null, accendi: boolean) => {
      if (davanti === guardato && poi === prossimo && accendi === luce) return;
      const eraQui = qui;
      guardato = davanti; prossimo = poi; luce = accendi;
      if (davanti) { qui = posti.indexOf(davanti); parti(); }
      // Chi è arrivato di corsa non aspetta il suo turno.
      if (davanti && !accesi.has(davanti) && !persi.has(davanti)) monta(davanti);
      if (qui !== eraQui && indietro < posti.length) {
        for (const posto of [...accesi.keys()]) if (!serve(posto)) smonta(posto);
        avanti();
      }
      mostra();
    },
    chiudi: () => {
      removeEventListener('load', parti);
      clearTimeout(attesa); clearTimeout(scorta);
      partiti = false;
      for (const posto of [...accesi.keys()]) smonta(posto);
    },
  };
}
