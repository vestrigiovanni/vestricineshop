'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from 'react';
import { useMotionValue, useMotionValueEvent, useSpring, type MotionValue } from 'motion/react';

/**
 * Lo scorrimento della pagina del film, letto una volta per tutti.
 *
 * Resta quello del browser: qui se ne ricava solo un numero (i pixel percorsi),
 * e da quello ogni pezzo calcola a che punto è. Le posizioni si misurano quando
 * la pagina cambia forma, mai mentre si scorre.
 *
 * Mentre è aperta la prenotazione il numero si ferma: il cassetto fissa il body
 * (su iPhone è l'unico modo per bloccare lo sfondo), il browser dice "zero" e la
 * pagina dietro tornerebbe all'inizio per poi ricorrere giù alla chiusura.
 */
export interface Scorrimento {
  y: MotionValue<number>;
  /** L'altezza dello schermo con le barre del telefono aperte (100svh): non cambia mentre si scorre. */
  sonda: RefObject<HTMLDivElement | null>;
  fermo: RefObject<boolean>;
}

const Contesto = createContext<Scorrimento | null>(null);
export const ScorrimentoProvider = Contesto.Provider;
export function useScorrimento(): Scorrimento {
  const c = useContext(Contesto);
  if (!c) throw new Error('Serve ScorrimentoProvider');
  return c;
}

export function useCreaScorrimento(bloccato: boolean): Scorrimento {
  const y = useMotionValue(0);
  const sonda = useRef<HTMLDivElement>(null);
  const fermo = useRef(false);
  useEffect(() => {
    fermo.current = bloccato;
    if (!bloccato) y.set(window.scrollY);
  }, [bloccato, y]);
  useEffect(() => {
    const leggi = () => { if (!fermo.current) y.set(window.scrollY); };
    leggi();
    addEventListener('scroll', leggi, { passive: true });
    return () => removeEventListener('scroll', leggi);
  }, [y]);
  return useMemo(() => ({ y, sonda, fermo }), [y]);
}

const MENO = '(prefers-reduced-motion: reduce)';
/**
 * Chi ha chiesto meno movimento. Il server non lo sa e risponde no, e il browser
 * comincia da lì: `useReducedMotion` di Motion lo legge subito, e la pagina
 * appena arrivata non combaciava più con quella del server.
 */
export const useMenoMovimento = () => useSyncExternalStore(
  fatto => { const m = matchMedia(MENO); m.addEventListener('change', fatto); return () => m.removeEventListener('change', fatto); },
  () => matchMedia(MENO).matches,
  () => false,
);

export const stringi = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
/** Parte piano, corre, si posa: la curva di tutto ciò che segue il dito. */
export const morbido = (v: number) => { const t = stringi(v); return t * t * (3 - 2 * t); };
export const fra = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Quanto si è percorso di un tratto di pagina, da 0 a 1. `tratto` riceve dove
 * comincia l'elemento, quanto è alto e quanto è alto lo schermo, e dice fra
 * quali due punti dello scorrimento si va da 0 a 1. Va definita fuori dal
 * componente (o tenuta ferma): si rimisura solo se cambia.
 */
export function useTratto(ref: RefObject<HTMLElement | null>, tratto: (top: number, h: number, vh: number) => [number, number]): MotionValue<number> {
  const { y, sonda, fermo } = useScorrimento();
  const p = useMotionValue(0);
  const punti = useRef<[number, number] | null>(null);
  const aggiorna = () => {
    if (!punti.current) return;
    const [da, a] = punti.current;
    p.set(stringi((y.get() - da) / Math.max(1, a - da)));
  };
  useMotionValueEvent(y, 'change', aggiorna);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const misura = () => {
      raf = 0;
      if (fermo.current) return;
      // `offsetTop` e non `getBoundingClientRect`: le trasformazioni in corso non contano.
      let top = 0;
      for (let n: HTMLElement | null = el; n; n = n.offsetParent as HTMLElement | null) top += n.offsetTop;
      punti.current = tratto(top, el.offsetHeight, sonda.current?.offsetHeight || innerHeight);
      const [da, a] = punti.current;
      p.set(stringi((window.scrollY - da) / Math.max(1, a - da)));
    };
    const chiedi = () => { if (!raf) raf = requestAnimationFrame(misura); };
    misura();
    const ro = new ResizeObserver(chiedi);
    ro.observe(document.body);
    addEventListener('resize', chiedi);
    return () => { ro.disconnect(); removeEventListener('resize', chiedi); cancelAnimationFrame(raf); };
  }, [ref, tratto, p, fermo, sonda]);
  return p;
}

export interface Tatto {
  /** Dov'è il mouse o il dito, da -1 a 1 sui due assi; torna a 0 quando se ne va. */
  x: MotionValue<number>;
  y: MotionValue<number>;
  /** Da 0 a 1 mentre si preme. */
  premuto: MotionValue<number>;
}

/**
 * Il mouse e il dito sull'apertura. Col dito si ascolta il tocco senza
 * bloccarlo (`passive`): la pagina scorre lo stesso, e intanto il logo lo segue.
 */
export function useTatto(ref: RefObject<HTMLElement | null>, spento: boolean): Tatto {
  const x = useMotionValue(0), y = useMotionValue(0), premuto = useMotionValue(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || spento) return;
    const verso = (cx: number, cy: number) => { x.set((cx / innerWidth) * 2 - 1); y.set((cy / innerHeight) * 2 - 1); };
    const lascia = () => { x.set(0); y.set(0); premuto.set(0); };
    const mouse = (e: PointerEvent) => { if (e.pointerType === 'mouse') verso(e.clientX, e.clientY); };
    const giu = () => premuto.set(1), su = () => premuto.set(0);
    const dito = (e: TouchEvent) => { const t = e.touches[0]; if (t) { verso(t.clientX, t.clientY); premuto.set(1); } };
    const passivo = { passive: true } as const;
    el.addEventListener('pointermove', mouse, passivo);
    el.addEventListener('pointerleave', lascia);
    el.addEventListener('mousedown', giu);
    addEventListener('mouseup', su);
    el.addEventListener('touchstart', dito, passivo);
    el.addEventListener('touchmove', dito, passivo);
    el.addEventListener('touchend', lascia);
    el.addEventListener('touchcancel', lascia);
    return () => {
      el.removeEventListener('pointermove', mouse);
      el.removeEventListener('pointerleave', lascia);
      el.removeEventListener('mousedown', giu);
      removeEventListener('mouseup', su);
      el.removeEventListener('touchstart', dito);
      el.removeEventListener('touchmove', dito);
      el.removeEventListener('touchend', lascia);
      el.removeEventListener('touchcancel', lascia);
    };
  }, [ref, spento, x, y, premuto]);
  return { x, y, premuto };
}

/** Le molle della pagina: il logo risponde subito, la sua luce gli va dietro. */
export const useMollaPronta = (v: MotionValue<number>) => useSpring(v, { stiffness: 210, damping: 22, mass: 0.7 });
export const useMollaPigra = (v: MotionValue<number>) => useSpring(v, { stiffness: 58, damping: 13, mass: 0.9 });
