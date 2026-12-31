'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { fra, morbido, stringi } from '../Film/scorrimento';
import Numero from './Numero';
import { Occhiello, Scritta } from './Scritta';
import { DURATA, INIZIO, filmDelGiorno, giornoSotto, leggiGiorno, nomeGiorno, posto } from './notte';
import s from './Capodanno.module.css';

/** I film di un anno: arrivano da `anno.json` solo quando servono. */
interface Anno { titoli: string[]; giorni: string[] }

const ULTIMO = 364;
const RIGHE = 7;
const ORA = new Intl.DateTimeFormat('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
/** Le tacche dell'asta, una ogni dieci minuti di orologio. */
const TACCHE = Array.from({ length: 16 }, (_, i) => i * 10).filter(m => m !== 130);

const minuti = (m: number) => ({ '--m': m }) as CSSProperties;

/**
 * Il viaggio della palla, dalla prima schermata al buio in sala. È lo zero del
 * 2026; scende dall'asta della L e va a posarsi sul 31 dicembre, l'ultimo punto
 * dell'anno; poi scende per i 159 minuti del film, passa la mezzanotte (dove fa
 * uno dei quattro zeri) e alla fine cresce fino a coprire lo schermo.
 *
 * Sta ferma sullo schermo con `position: sticky`, così non trema; lo
 * scorrimento le cambia solo posto e misura, con `transform`. A chi ha chiesto
 * meno movimento resta nella prima schermata, e l'anno si vede già pieno.
 */
export default function Viaggio({ nuovo, meno, fermo, children, primaCarta }: {
  /** Dopo mezzanotte la prima schermata dice 2027. */
  nuovo: boolean; meno: boolean; fermo: RefObject<boolean>;
  /** Quello che sta scritto nella prima schermata, accanto all'asta. */
  children: ReactNode; primaCarta: string;
}) {
  const viaggio = useRef<HTMLDivElement>(null), sede = useRef<HTMLDivElement>(null), palla = useRef<HTMLDivElement>(null);
  const annoRef = useRef<HTMLElement>(null), palco = useRef<HTMLDivElement>(null), disco = useRef<HTMLDivElement>(null), ultima = useRef<HTMLSpanElement>(null), foglio = useRef<HTMLCanvasElement>(null);
  const asta = useRef<HTMLElement>(null), fermata = useRef<HTMLDivElement>(null), oraDetta = useRef<HTMLElement>(null), minutoDetto = useRef<HTMLSpanElement>(null);
  const buio = useRef<HTMLDivElement>(null);
  const [anno, setAnno] = useState<Anno | null>(null);
  const [viva, setViva] = useState(false);
  const [giorno, setGiorno] = useState(ULTIMO);
  const [sotto, setSotto] = useState(-1);
  const stato = useRef({ giorni: 365, sotto: -1, larga: 0 });
  const dipingi = useRef(() => {});

  useEffect(() => { let via = false; void import('./anno.json').then(m => { if (!via) setAnno(m.default); }); return () => { via = true; }; }, []);

  // L'anno in punti: gennaio al centro, dicembre sul bordo.
  useEffect(() => {
    const tela = foglio.current, box = disco.current, c = tela?.getContext('2d');
    if (!tela || !box || !c || !anno) return;
    const quanti = anno.giorni.map(g => (g ? g.split(' ').length : 0)), dove = quanti.map((_, i) => posto(i));
    dipingi.current = () => {
      const { giorni, sotto: q, larga } = stato.current;
      if (!larga) return;
      const R = larga / 2 * 0.955, o = larga / 2;
      c.clearRect(0, 0, larga, larga);
      // Un giorno che deve ancora arrivare è un granello.
      c.fillStyle = '#17131a'; c.globalAlpha = 0.24; c.beginPath();
      for (let i = Math.floor(giorni); i < ULTIMO; i++) { const p = dove[i]; c.moveTo(o + p.x * R + 1, o + p.y * R); c.arc(o + p.x * R, o + p.y * R, R * 0.0048, 0, 7); }
      c.fill(); c.globalAlpha = 1; c.beginPath();
      for (let i = 0; i < Math.min(ULTIMO, giorni); i++) {
        const k = stringi(giorni - i), p = dove[i], r = R * (quanti[i] ? 0.0112 * Math.sqrt(quanti[i]) : 0.0048) * (0.3 + 0.7 * k);
        c.moveTo(o + p.x * R + r, o + p.y * R); c.arc(o + p.x * R, o + p.y * R, r, 0, 7);
      }
      c.fill();
      const segnato = q >= 0 ? q : giorni < 365 ? Math.max(0, Math.ceil(giorni) - 1) : -1;
      if (segnato >= 0 && segnato < ULTIMO) {
        const p = dove[segnato]; c.lineWidth = Math.max(2, R * 0.009); c.strokeStyle = '#c4574f';
        c.beginPath(); c.arc(o + p.x * R, o + p.y * R, R * (0.0112 * Math.sqrt(quanti[segnato] || 0.4) + 0.021), 0, 7); c.stroke();
      }
    };
    const misura = () => {
      const l = box.clientWidth, d = Math.min(2, devicePixelRatio || 1);
      stato.current.larga = l; tela.width = tela.height = Math.round(l * d); c.setTransform(d, 0, 0, d, 0, 0);
      dipingi.current();
    };
    const ro = new ResizeObserver(misura); ro.observe(box); misura();
    return () => { ro.disconnect(); dipingi.current = () => {}; };
  }, [anno]);

  useEffect(() => { stato.current.sotto = sotto; dipingi.current(); }, [sotto]);

  // La regia: dove sta la palla a ogni punto dello scorrimento.
  useEffect(() => {
    const st = stato.current;
    if (meno) return;
    let raf = 0, m: ReturnType<typeof leggi> = null;
    function leggi() {
      const v = viaggio.current, a = annoRef.current, p = palco.current, u = ultima.current, z = sede.current, f = fermata.current, l = asta.current, b = buio.current, t = palla.current;
      if (!v || !a || !p || !u || !z || !f || !l || !b || !t) return null;
      const su = (el: HTMLElement) => el.getBoundingClientRect().top + scrollY, vh = p.offsetHeight;
      const zr = z.getBoundingClientRect(), pr = p.getBoundingClientRect(), ur = u.getBoundingClientRect(), lr = l.getBoundingClientRect();
      const D = zr.width, H = su(a);
      return {
        vh, D, H, fine: H + a.offsetHeight - vh,
        x0: zr.left + D / 2, y0: zr.top + scrollY + D / 2,
        x1: ur.left + ur.width / 2, y1: ur.top - pr.top + ur.height / 2, d1: ur.width,
        x2: lr.left + lr.width / 2, y2: parseFloat(getComputedStyle(f).top) + f.offsetHeight / 2, d2: parseFloat(getComputedStyle(f).getPropertyValue('--diametro')) || f.offsetHeight,
        asta: su(l), alta: l.offsetHeight, buio: su(b.parentElement!), corsa: b.parentElement!.offsetHeight - vh, raggio: Math.hypot(innerWidth, vh),
      };
    }
    const disegna = () => {
      raf = 0;
      if (!m || fermo.current || !palla.current) return;
      const y = scrollY, { vh, D, H, fine } = m;
      if (y > m.buio + m.corsa + vh) return;
      let x = m.x0, cy = m.y0, d = D, vedi = 1;
      if (y <= H) {
        const t = morbido((y / H - 0.2) / 0.8);
        x = fra(m.x0, m.x1, t); cy = fra(m.y0, m.y1, t); d = fra(D, m.d1, morbido((y / H - 0.1) / 0.8));
      } else {
        const t = morbido((y - fine) / (vh * 0.85));
        x = fra(m.x1, m.x2, t); cy = fra(m.y1, m.y2, t); d = fra(m.d1, m.d2, t);
      }
      // L'anno si riempie, poi la palla cade al suo posto.
      if (y > H - vh && y < fine + vh) {
        const q = stringi((y - H) / Math.max(1, fine - H)), g = stringi(q / 0.9) * 365;
        if (y <= fine) cy -= (1 - morbido((q - 0.9) / 0.05)) * m.d1 * 0.42 * morbido((y - H * 0.7) / (H * 0.3));
        if (Math.abs(g - st.giorni) > 0.01) { st.giorni = g; dipingi.current(); setGiorno(Math.min(ULTIMO, Math.max(0, Math.ceil(g) - 1))); }
      }
      // I minuti del film, letti accanto alla palla.
      const min = (y + m.y2 - m.asta) / m.alta * DURATA;
      if (min > -12 && min < DURATA + 30 && oraDetta.current && minutoDetto.current) {
        const n = Math.round(Math.min(DURATA, Math.max(0, min)));
        const o = ORA.format(INIZIO + n * 60_000);
        if (oraDetta.current.textContent !== o) { oraDetta.current.textContent = o; minutoDetto.current.textContent = n === 0 ? 'inizio' : `minuto ${n}`; }
      }
      // E alla fine copre tutto.
      const k = stringi((y - m.buio) / (m.corsa * 0.92)), b = buio.current!, raggio = fra(m.d2 / 2 - 1, m.raggio, k * k * (1.6 - 0.6 * k));
      if (k > 0) { d = raggio * 2 + 2; vedi = 1 - stringi((k - 0.06) / 0.24); }
      b.style.visibility = k > 0 ? 'visible' : 'hidden';
      b.style.clipPath = k >= 1 ? 'none' : `circle(${raggio.toFixed(1)}px at ${m.x2.toFixed(1)}px ${m.y2.toFixed(1)}px)`;
      const t = palla.current;
      t.style.transform = `translate3d(${(x - m.x0).toFixed(2)}px,${(cy - m.y0).toFixed(2)}px,0) scale(${(d / D).toFixed(4)})`;
      t.style.opacity = String(vedi);
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(disegna); };
    const misura = () => { if (fermo.current) return; m = leggi(); chiedi(); };
    setViva(true);
    const primo = requestAnimationFrame(misura);
    const ro = new ResizeObserver(misura);
    if (viaggio.current) ro.observe(viaggio.current);
    addEventListener('scroll', chiedi, { passive: true });
    addEventListener('resize', misura);
    return () => { ro.disconnect(); removeEventListener('scroll', chiedi); removeEventListener('resize', misura); cancelAnimationFrame(raf); cancelAnimationFrame(primo); setViva(false); st.giorni = 365; dipingi.current(); setGiorno(ULTIMO); };
  }, [meno, fermo]);

  const punta = (e: React.PointerEvent) => {
    const r = disco.current!.getBoundingClientRect(), R = r.width / 2;
    const i = giornoSotto((e.clientX - r.left - R) / (R * 0.955), (e.clientY - r.top - R) / (R * 0.955));
    setSotto(i <= giorno ? i : -1);
  };

  const scelto = sotto >= 0 ? sotto : giorno;
  return (
    <div className={s.viaggio} ref={viaggio} data-viva={viva ? '' : undefined}>
      <div className={s.binario} aria-hidden="true">
        <div className={s.sede} ref={sede} />
        <div className={s.palla} ref={palla}>
          {/* eslint-disable-next-line @next/next/no-img-element -- già della misura giusta */}
          <img src={`/capodanno/${nuovo ? 'palla-rosa' : 'palla'}.webp`} width={900} height={900} alt="" fetchPriority="high" draggable={false} />
        </div>
      </div>

      <section className={s.apertura} data-tinta={primaCarta}>
        <div className={s.cifre}><Numero n={nuovo ? '2027' : '2026'} colore={nuovo ? 'neve' : undefined} grande senzaZero={1} /></div>
        <span className={s.asta} aria-hidden="true" />
        <Occhiello className={s.occhiello} />
        <h1 className={s.titolo}><Scritta /></h1>
        {children}
      </section>

      <section className={s.anno} ref={annoRef} data-tinta="#cff2ea" aria-labelledby="anno">
        <div className={s.palco} ref={palco}>
          <h2 id="anno">Ogni punto è un giorno del 2026 al Vestri Cinema. Più è grande, più film c’erano.</h2>
          <div className={s.disco} ref={disco} onPointerMove={e => { if (e.pointerType === 'mouse') punta(e); }} onPointerLeave={() => setSotto(-1)} onPointerDown={punta}>
            <canvas ref={foglio} role="img" aria-label="Un disco di 365 punti, uno per ogni giorno del 2026: gennaio è al centro, dicembre sul bordo, il 31 dicembre in cima." />
            <span className={s.ultima} ref={ultima} />
          </div>
          <Giorno anno={anno} i={scelto} />
        </div>
      </section>

      <section className={s.passaggio} data-tinta="#cff2ea" aria-label="Il film, minuto per minuto">
        <span className={s.filo} ref={asta} aria-hidden="true" />
        {TACCHE.map(m => <span key={m} className={s.tacca} style={minuti(m)} aria-hidden="true">{m % 20 === 0 || m === 150 ? null : ORA.format(INIZIO + m * 60_000)}</span>)}
        <div className={s.lungo}><div className={s.fermata} ref={fermata} aria-hidden="true"><b ref={oraDetta}>21:50</b><span ref={minutoDetto}>inizio</span></div></div>
        <p className={s.battuta} style={minuti(0)}>Alle 21:50 si spengono le luci in Sala Niccolini.</p>
        <h2 className={s.frase}>
          <span style={minuti(24)}>Comincia nel <Numero n="2026" palla="palla" /></span>
          <span style={minuti(137.5)}>e finisce nel <Numero n="2027" colore="neve" palla="palla-rosa" /></span>
        </h2>
        <p className={s.nota} style={minuti(76)}>Dal novembre 2022 al Vestri Cinema sono cominciate quasi cinquemila proiezioni. Questa è la prima che passa da un anno all’altro.</p>
        <div className={s.mezzanotte} style={minuti(130)}><Numero n="00:00" detto="Mezzanotte" palla="palla" senzaZero={meno ? undefined : 0} palline /></div>
        <p className={s.battuta} style={minuti(130)} data-mezza="">Minuto 130 del film. Comincia il 2027.</p>
        <p className={s.battuta} style={minuti(159)} data-fine="">Alle 00:29 si riaccendono le luci.</p>
      </section>

      <div className={s.inghiotte} data-tinta="#f1a39e" aria-hidden="true"><div className={s.buio} ref={buio} /></div>
    </div>
  );
}

/** Il giorno sotto la palla: la data, i film che si sono visti e a quante proiezioni si era arrivati. */
function Giorno({ anno, i }: { anno: Anno | null; i: number }) {
  const conta = anno ? anno.giorni.slice(0, i + 1).reduce((a, g) => a + (g ? g.split(' ').length : 0), 0) : 1879;
  const film = anno ? filmDelGiorno(anno.giorni[i], anno.titoli) : ['La bola negra'];
  const orari = anno ? leggiGiorno(anno.giorni[i], anno.titoli) : [];
  const righe = i === ULTIMO ? [...film].reverse() : film;
  return (
    <div className={s.giorno} data-ultimo={i === ULTIMO ? '' : undefined}>
      <p className={s.conto}><Numero n={conta.toLocaleString('it-IT', { useGrouping: 'always' } as Intl.NumberFormatOptions)} detto={String(conta)} /> <span>{conta === 1 ? 'proiezione' : 'proiezioni'}</span></p>
      <p className={s.data}>{nomeGiorno(i)}{film.length > 1 && <small>{film.length} film</small>}</p>
      <ul>
        {righe.slice(0, film.length > RIGHE ? RIGHE - 1 : RIGHE).map(f => <li key={f}><span>{orari.find(o => o.film === f)?.ora}</span> {f}</li>)}
        {film.length > RIGHE && <li><span /> e altri {film.length - RIGHE + 1}</li>}
        {!film.length && <li>Nessun film.</li>}
      </ul>
      {i === ULTIMO && <p className={s.ultimaFrase}>È l’ultima proiezione dell’anno.</p>}
    </div>
  );
}
