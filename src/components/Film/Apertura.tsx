'use client';

import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import { motion, useMotionValue, useTransform, useVelocity } from 'motion/react';
import type { LuceFilm } from '@/services/logoFilm';
import { fra, morbido, stringi, useMollaPigra, useMollaPronta, useScorrimento, useTatto, useTratto } from './scorrimento';
import s from './Apertura.module.css';

/** Dopo quanto scorrimento (in schermi) il logo è arrivato in cima. */
const CORSA = 0.62;
/** Mentre gli ultimi giorni escono, il logo piccolo e la sua luce si spengono: il racconto comincia dal nero. */
const USCITA = (top: number, h: number, vh: number): [number, number] => [top + h - vh * 0.42, top + h - vh * 0.12];

/**
 * L'apertura: il logo del film, grande, nella sua luce. Segue il mouse e il
 * dito; scorrendo si rimpicciolisce e va a posarsi in cima, mentre da sotto
 * salgono i giorni (`children`). La luce gli va dietro con una molla più pigra,
 * come fumo: per questo si vede che è luce e non un'ombra incollata.
 */
export default function Apertura({ titolo, luce, spento, children }: { titolo: string; luce: LuceFilm; spento: boolean; children: ReactNode }) {
  const { y, sonda } = useScorrimento();
  const atto = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLDivElement>(null);
  const gruppo = useRef<HTMLDivElement>(null);
  const cima = useRef<HTMLSpanElement>(null);
  const tatto = useTatto(campo, spento);

  // Dove va a finire il logo: quanto piccolo, e di quanto sale. Si misura quando cambia lo schermo.
  const meta = useRef({ scala: 0.3, su: -300, vh: 800 });
  const e = useMotionValue(0);
  const aggiorna = useCallback((v: number) => e.set(morbido(v / (meta.current.vh * CORSA))), [e]);
  useEffect(() => {
    const el = gruppo.current;
    if (!el || spento) return;
    const misura = () => {
      const vh = sonda.current?.offsetHeight || innerHeight;
      const stretto = innerWidth <= 860;
      const w = el.offsetWidth, h = el.offsetHeight;
      const scala = Math.min(1, (stretto ? 44 : 58) / h, (stretto ? innerWidth * 0.44 : 340) / w);
      // `offsetTop` è già il centro: il gruppo è centrato sul suo punto con `translate`.
      meta.current = { scala, su: (cima.current?.offsetTop ?? 42) - el.offsetTop, vh };
      aggiorna(y.get());
    };
    misura();
    const ro = new ResizeObserver(misura);
    ro.observe(el);
    addEventListener('resize', misura);
    const via = y.on('change', aggiorna);
    return () => { ro.disconnect(); removeEventListener('resize', misura); via(); };
  }, [aggiorna, sonda, spento, y]);

  const segue = useMollaPronta(e);
  const scala = useTransform(segue, v => fra(1, meta.current.scala, v));
  const su = useTransform(segue, v => meta.current.su * v);

  // Il logo si inclina verso chi lo tocca; arrivato in cima sta fermo.
  const px = useMollaPronta(tatto.x), py = useMollaPronta(tatto.y), giu = useMollaPronta(tatto.premuto);
  const ruotaY = useTransform(() => px.get() * 11 * (1 - segue.get()));
  const ruotaX = useTransform(() => -py.get() * 9 * (1 - segue.get()));
  const x = useTransform(() => px.get() * 14 * (1 - segue.get()));
  const yy = useTransform(() => py.get() * 10 * (1 - segue.get()));
  const preme = useTransform(giu, v => 1 - v * 0.045);

  // La luce: va verso il dito più del logo, resta indietro quando si scorre, si allarga quando si preme.
  const lx = useMollaPigra(tatto.x), ly = useMollaPigra(tatto.y), lg = useMollaPigra(tatto.premuto);
  const scia = useMollaPigra(useVelocity(y));
  const luceX = useTransform(() => lx.get() * 46 * (1 - segue.get()));
  const luceY = useTransform(() => ly.get() * 34 * (1 - segue.get()) + Math.max(-90, Math.min(90, scia.get() * 0.035)));
  const luceScala = useTransform(() => 1 + lg.get() * 0.14 + Math.min(0.22, Math.abs(scia.get()) * 0.00008));
  const luceForza = useTransform(segue, v => fra(1, 0.62, v));
  const fascia = useTransform(segue, v => stringi((v - 0.45) / 0.4));

  const congedo = useTransform(useTratto(atto, USCITA), [0, 1], [1, 0]);
  // Spento del tutto, il piano si toglie: se no il respiro della luce continuerebbe
  // a farsi ridisegnare, invisibile, per tutto il racconto.
  const presente = useTransform(congedo, v => (v > 0.001 ? 'visible' : 'hidden'));

  const { logo, aura } = luce;
  return (
    <div ref={atto} className={s.atto}>
      <div className={s.fermo}>
        <motion.div className={s.piano} style={spento ? undefined : { opacity: congedo, visibility: presente }}>
          <motion.div className={s.fascia} style={spento ? undefined : { opacity: fascia }} />
          <span ref={cima} className={s.cima} aria-hidden />
          <motion.div ref={gruppo} className={s.gruppo} data-scritto={logo ? undefined : ''} style={{ '--forma': logo?.forma, ...(spento ? {} : { scale: scala, y: su }) } as object}>
            {aura && (
              <motion.div aria-hidden className={s.luce} style={{ inset: `${-aura.fuoriY * 100}% ${-aura.fuoriX * 100}%`, ...(spento ? {} : { x: luceX, y: luceY, scale: luceScala, opacity: luceForza }) }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- un'immagine di pochi KB, già dentro la pagina */}
                <img src={aura.src} alt="" className={s.aura} />
              </motion.div>
            )}
            <motion.h1 className={s.titolo} style={spento ? undefined : { x, y: yy, rotateX: ruotaX, rotateY: ruotaY, scale: preme, transformPerspective: 900 }}>
              {logo ? (
                // eslint-disable-next-line @next/next/no-img-element -- le misure le fa la nostra rotta, dall'originale di TMDB
                <img
                  className={s.logo}
                  src={`/api/film/logo/${logo.file}?w=1000`}
                  srcSet={[480, 1000, 1800].map(w => `/api/film/logo/${logo.file}?w=${w} ${w}w`).join(', ')}
                  sizes="(max-width: 860px) 84vw, 62vw"
                  alt={titolo}
                  fetchPriority="high"
                  decoding="async"
                  draggable={false}
                />
              ) : <span className={s.scritto} data-lungo={titolo.length > 18 ? '' : undefined}>{titolo}</span>}
            </motion.h1>
          </motion.div>
        </motion.div>
      </div>
      {/* Dove si sente il dito: lo schermo dell'apertura, sotto i giorni. */}
      <div ref={campo} className={s.campo} />
      <div className={s.sotto}>{children}</div>
    </div>
  );
}
