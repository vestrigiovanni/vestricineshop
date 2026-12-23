'use client';

import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from 'react';
import { useMotionValue, useMotionValueEvent, useSpring, type MotionValue } from 'motion/react';
import { ascoltaPendenza, type Verso } from './pendenza';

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

const GIRATO = '(orientation: landscape) and (pointer: coarse) and (max-height: 540px)';

/**
 * Il telefono girato in orizzontale è lo schermo del cinema: si va dritti al
 * trailer, in fondo alla pagina. Rimettendolo in piedi si torna dov'era, a meno
 * che nel frattempo non si sia andati altrove. Dice se adesso è girato.
 */
export function useGirato(attivo: boolean): boolean {
  const girato = useSyncExternalStore(
    fatto => { const m = matchMedia(GIRATO); m.addEventListener('change', fatto); return () => m.removeEventListener('change', fatto); },
    () => matchMedia(GIRATO).matches,
    () => false,
  );
  const prima = useRef({ y: 0, inFondo: false, valido: false });
  const vecchio = useRef(false), eraInFondo = useRef(false);
  useEffect(() => {
    const manca = () => document.documentElement.scrollHeight - innerHeight - window.scrollY;
    const segna = () => { if (!matchMedia(GIRATO).matches) prima.current = { y: window.scrollY, inFondo: manca() < innerHeight * 0.3, valido: true }; };
    segna();
    addEventListener('scroll', segna, { passive: true });
    return () => removeEventListener('scroll', segna);
  }, []);
  useEffect(() => {
    if (girato === vecchio.current) return;
    vecchio.current = girato;
    // Chi arriva col telefono già girato vede la pagina dall'inizio, come tutti.
    if (!attivo || !prima.current.valido) return;
    const { y, inFondo } = prima.current;
    const vai = () => window.scrollTo({ top: girato || inFondo ? document.documentElement.scrollHeight : y, behavior: 'instant' });
    if (!girato && !eraInFondo.current) return;
    vai();
    // Il telefono finisce di girarsi dopo: le misure cambiano ancora.
    const t = [120, 420].map(ms => setTimeout(vai, ms));
    return () => t.forEach(clearTimeout);
  }, [girato, attivo]);
  useEffect(() => {
    if (!girato) return;
    const segna = () => { eraInFondo.current = document.documentElement.scrollHeight - innerHeight - window.scrollY < innerHeight * 0.6; };
    addEventListener('scroll', segna, { passive: true });
    return () => removeEventListener('scroll', segna);
  }, [girato]);
  return girato;
}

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
  /** Dov'è il mouse o il dito, o da che parte pende il telefono: da -1 a 1 sui due assi. */
  x: MotionValue<number>;
  y: MotionValue<number>;
  /** Da 0 a 1 mentre si preme. */
  premuto: MotionValue<number>;
}

/** Quanti millisecondi la luce resta dov'era il dito: un tocco veloce si deve vedere. */
const RESTA = 420;

/**
 * Il mouse, il dito e l'inclinazione del telefono sull'apertura. Col dito si
 * ascolta il tocco senza bloccarlo (`passive`): la pagina scorre lo stesso, e
 * intanto il logo lo segue. Finché si tocca comanda il dito; quando si lascia,
 * torna a comandare l'inclinazione (senza sensori, il centro).
 */
export function useTatto(ref: RefObject<HTMLElement | null>, spento: boolean): Tatto {
  const x = useMotionValue(0), y = useMotionValue(0), premuto = useMotionValue(0);
  useEffect(() => {
    const el = ref.current;
    if (!el || spento) return;
    let pende: Verso = { x: 0, y: 0 }, tocca = false, attesa = 0;
    const riposo = () => { tocca = false; x.set(pende.x); y.set(pende.y); };
    const verso = (cx: number, cy: number) => { clearTimeout(attesa); tocca = true; x.set((cx / innerWidth) * 2 - 1); y.set((cy / innerHeight) * 2 - 1); };
    const mouse = (e: PointerEvent) => { if (e.pointerType === 'mouse') verso(e.clientX, e.clientY); };
    const esce = (e: PointerEvent) => { if (e.pointerType === 'mouse') { premuto.set(0); riposo(); } };
    const giu = () => premuto.set(1), su = () => premuto.set(0);
    const dito = (e: TouchEvent) => { const t = e.touches[0]; if (t) { verso(t.clientX, t.clientY); premuto.set(1); } };
    const lascia = () => { premuto.set(0); clearTimeout(attesa); attesa = window.setTimeout(riposo, RESTA); };
    const passivo = { passive: true } as const;
    el.addEventListener('pointermove', mouse, passivo);
    el.addEventListener('pointerleave', esce);
    el.addEventListener('mousedown', giu);
    addEventListener('mouseup', su);
    el.addEventListener('touchstart', dito, passivo);
    el.addEventListener('touchmove', dito, passivo);
    el.addEventListener('touchend', lascia);
    el.addEventListener('touchcancel', lascia);
    const viaPende = ascoltaPendenza(el, v => { pende = v; if (!tocca) riposo(); });
    return () => {
      clearTimeout(attesa);
      viaPende();
      el.removeEventListener('pointermove', mouse);
      el.removeEventListener('pointerleave', esce);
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
