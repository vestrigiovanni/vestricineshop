'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { toCinemaDayKey } from '@/utils/cinemaDate';
import { linkFilm } from '@/utils/linkFilm';
import { titoliDiCoda, type Voce } from './cartellone';
import type { Giorno } from './programma';
import { useStanze, varDi } from './Luce';
import { divieto, divietoEsteso, durata, giornoBreve, lingua, posti, quando, tecnica, unisci, type Show } from './metadati';
import { Film, img, ora } from './shared';
import base from './Home.module.css';
import s from './Coda.module.css';

/** Il fotogramma cambia quando si smette di scorrere, come la luce della stanza (Luce.tsx): non a ogni titolo che passa. */
const FERMO = 140;

/**
 * I titoli di coda: i loghi dei film scorrono al centro, come alla fine di un
 * film, con le date dall'altra parte. Quello a metà schermo si accende, e il suo
 * fotogramma riempie la sala. Scorre il browser: qui si guarda solo chi è al centro.
 */
export default function Coda({ titolo, giorni, now }: { titolo: string; giorni: Giorno<Film>[]; now: Date }) {
  const { stanze } = useStanze();
  const { voci, finale } = useMemo(() => titoliDiCoda(giorni), [giorni]);
  const righe = useRef<HTMLOListElement>(null);
  const [acceso, setAcceso] = useState<number | null>(null);
  const [quadro, setQuadro] = useState<number | null>(null);
  const chiavi = [...voci, ...(finale ? [finale] : [])].map(v => v.movie.id).join();

  useEffect(() => {
    const el = righe.current;
    if (!el) return;
    let timer = 0, centro: number | null = null;
    const alCentro = new Set<number>();
    const aspetta = () => { clearTimeout(timer); timer = window.setTimeout(() => setQuadro(centro), FERMO); };
    const io = new IntersectionObserver(es => {
      for (const e of es) {
        const id = Number((e.target as HTMLElement).dataset.programmaFilm);
        if (e.isIntersecting) alCentro.add(id); else alCentro.delete(id);
      }
      // Sul confine fra due righe ce ne sono due: vince quella che è arrivata per ultima.
      centro = [...alCentro].at(-1) ?? null;
      setAcceso(centro);
      aspetta();
    }, { rootMargin: '-50% 0px -50% 0px' });
    for (const li of el.children) io.observe(li);
    addEventListener('scroll', aspetta, { passive: true });
    return () => { io.disconnect(); clearTimeout(timer); removeEventListener('scroll', aspetta); };
  }, [chiavi]);

  const riga = (v: Voce<Film>, ultimo = false) => (
    <li key={v.movie.id} className={ultimo ? s.finale : s.voce} data-programma-film={v.movie.id} data-acceso={acceso === v.movie.id ? '' : undefined} style={varDi(stanze[v.movie.id])}>
      <Marchio film={v.movie} show={v.shows[0]} grande={ultimo} />
      {ultimo ? <Giornate voce={v} now={now} /> : (
        <ul className={s.date} data-due={v.shows.length > 3 ? '' : undefined} style={{ '--file': Math.ceil(v.shows.length / 2) } as CSSProperties}>
          {v.shows.map(e => <li key={e.id}><Data film={v.movie} show={e} now={now}><span className={s.quando}>{giornoBreve(e.date, now)}</span></Data></li>)}
        </ul>
      )}
    </li>
  );

  return (
    <div className={s.coda} data-luce="buio">
      <Schermo film={[...voci, ...(finale ? [finale] : [])].map(v => v.movie)} id={quadro} />
      <h3 className={s.titolo} data-sc-in>{titolo}</h3>
      <ol ref={righe} className={s.titoli}>
        {voci.map(v => riga(v))}
        {finale && riga(finale, true)}
      </ol>
    </div>
  );
}

/** Quanto resta del fotogramma sul nero: le scritte ci stanno sopra. */
const LUCE = 0.3;

/** Lo schermo dietro: il fotogramma nuovo sfuma sopra il vecchio, quando è arrivato davvero. */
function Schermo({ film, id }: { film: Film[]; id: number | null }) {
  const [strati, setStrati] = useState<number[]>([]);
  if (id !== null && strati[strati.length - 1] !== id) setStrati([...strati.filter(x => x !== id), id].slice(-2));
  return (
    <div className={s.schermo} data-spento={id === null ? '' : undefined} aria-hidden>
      {strati.map((x, i) => {
        const f = film.find(y => y.id === x), path = f?.backdrop_path || f?.poster_path;
        const sopra = i === strati.length - 1;
        return path ? <Fotogramma key={x} path={path} onPieno={sopra && strati.length > 1 ? () => setStrati(p => (p[p.length - 1] === x ? [x] : p)) : undefined} /> : null;
      })}
    </div>
  );
}

/**
 * Un fotogramma già abbassato: si scurisce una volta sola, su una tela, e in
 * pagina va un'immagine opaca. Con `opacity: .3` Firefox rifondeva tutto lo
 * schermo a ogni passo, e la tela messa in pagina com'è costava altrettanto
 * (misurati il 24 dicembre 2026). La trasparenza c'è solo mentre sfuma.
 */
function Fotogramma({ path, onPieno }: { path: string; onPieno?: () => void }) {
  const [src, setSrc] = useState('');
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    let vivo = true, url = '';
    const im = new window.Image();
    im.decoding = 'async';
    im.crossOrigin = 'anonymous';
    im.onload = () => {
      const c = document.createElement('canvas');
      c.width = im.naturalWidth;
      c.height = im.naturalHeight;
      const x = c.getContext('2d', { alpha: false });
      if (!vivo || !x) return;
      x.fillStyle = '#070708';
      x.fillRect(0, 0, c.width, c.height);
      x.globalAlpha = LUCE;
      x.drawImage(im, 0, 0);
      c.toBlob(b => { if (b && vivo) setSrc(url = URL.createObjectURL(b)); }, 'image/jpeg', 0.9);
    };
    // `?luce`: in cache sta separata dalla stessa immagine chiesta senza CORS (vedi Luce.tsx).
    im.src = `${img(path, innerWidth * devicePixelRatio > 900 ? 'w1280' : 'w780')}?luce`;
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); };
  }, [path]);
  // eslint-disable-next-line @next/next/no-img-element -- è un'immagine fatta qui, nel browser
  return src ? <img src={src} alt="" data-visibile={pronto ? '' : undefined} onLoad={() => setPronto(true)} onTransitionEnd={onPieno} /> : null;
}

/** Il logo del film, grande per la sua forma: uno largo e uno alto pesano uguale. */
function Marchio({ film, show, grande }: { film: Film; show: Show; grande: boolean }) {
  const l = film.logoSala, vietato = divieto(film);
  const area = grande ? 60000 : 17000;
  const largo = l ? Math.min(Math.sqrt(area * l.forma), grande ? 640 : 410, (grande ? 230 : 124) * l.forma) : 0;
  return (
    <div className={s.marchio}>
      <h4 className={l ? s.logo : s.scritto} style={l ? { width: Math.round(largo), aspectRatio: l.forma } as CSSProperties : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element -- lo prepara già il sito, della misura giusta */}
        {l ? <img src={`/api/film/logo/${l.file}?w=${grande ? 1000 : 480}`} srcSet={`/api/film/logo/${l.file}?w=480 480w, /api/film/logo/${l.file}?w=1000 1000w`} sizes={`${Math.round(largo)}px`} alt={film.title} loading="lazy" decoding="async" /> : film.title}
      </h4>
      {l?.altroNome && <p className={s.inSala}>{film.title}</p>}
      <p className={s.dati}>
        {film.director}<br />
        {unisci([durata(film.runtime), lingua(show), ...tecnica(show)])}
        {vietato && <> <abbr className={base.divieto} title={divietoEsteso(film)}>{vietato}</abbr></>}
      </p>
    </div>
  );
}

/** Una data: si tocca l'ora e si prenota. */
function Data({ film, show, now, children }: { film: Film; show: Show; now: Date; children?: React.ReactNode }) {
  const p = posti(show);
  if (p.stato === 'esaurito') return <span className={s.data} data-esaurito>{children}<b>{ora(show)}</b><small>{p.testo}</small></span>;
  return (
    <Link href={linkFilm(film, show.id)} prefetch={false} className={s.data} aria-label={`Prenota ${film.title}, ${quando(show, now).toLowerCase()}`}>
      {children}<b>{ora(show)}</b>{p.stato === 'ultimi' && <small>{p.testo}</small>}
    </Link>
  );
}

/** Il film che chiude: le sue date giorno per giorno, a colonne. */
function Giornate({ voce, now }: { voce: Voce<Film>; now: Date }) {
  const giorni = new Map<string, Show[]>();
  for (const e of voce.shows) { const k = toCinemaDayKey(e.date); giorni.set(k, [...(giorni.get(k) || []), e]); }
  return (
    <ul className={s.giornate}>
      {[...giorni].map(([k, shows]) => (
        <li key={k}><span className={s.quando}>{giornoBreve(shows[0].date, now)}</span><div>{shows.map(e => <Data key={e.id} film={voce.movie} show={e} now={now} />)}</div></li>
      ))}
    </ul>
  );
}
