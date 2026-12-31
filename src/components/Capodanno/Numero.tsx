/* eslint-disable @next/next/no-img-element -- file piccoli già della misura giusta, in public/ */
import type { CSSProperties } from 'react';
import s from './Capodanno.module.css';

/** Quanto è larga ogni cifra dipinta, in parti della sua altezza. Lo zero è una palla. */
const LARGA: Record<string, number> = { 0: 0.84, 1: 0.393, 2: 0.616, 3: 0.6, 4: 0.628, 5: 0.612, 6: 0.547, 7: 0.601, 8: 0.547, 9: 0.536, ':': 0.208, '.': 0.196 };
const SEGNI: Record<string, string> = { ':': 'due', '.': 'punto' };
/** L'aria fra una cifra e l'altra. */
const ARIA = 0.035;

/** Quanto viene largo un numero, in em: serve a farlo stare in uno spazio dato. */
export const larghezza = (n: string) => [...n].reduce((a, c) => a + (LARGA[c] ?? 0.6), 0) + ARIA * (n.length - 1);

export type Palla = 'palla' | 'palla-p' | 'palla-rosa' | 'palla-notte' | 'palla-notte-p';

/**
 * Un numero dipinto a pennellate, col colore del titolo del film. Ogni zero è
 * una palla nera. La misura è quella del carattere: 1em è l'altezza delle cifre.
 * `grande` prende i file più definiti (ci sono solo per 2, 6 e 7).
 */
export default function Numero({ n, detto, palla = 'palla-p', colore, grande = false, className = '', style, senzaZero = -1, palline = false }: {
  n: string; /** Come lo legge chi non vede, se è diverso. */ detto?: string; palla?: Palla; colore?: 'neve'; grande?: boolean; className?: string; style?: CSSProperties;
  /** Uno zero da lasciare vuoto: ci passa la palla che viaggia. */ senzaZero?: number;
  /** Anche i due punti sono palle, piccole. */ palline?: boolean;
}) {
  return (
    <span className={`${s.numero} ${className}`} style={style} role="img" aria-label={detto ?? n}>
      {[...n].map((c, i) => (c === ':' && palline
        ? <span key={i} className={s.palline}><img src={`/capodanno/${palla}.webp`} alt="" /><img src={`/capodanno/${palla}.webp`} alt="" /></span>
        : c === '0' ? <img key={i} className={s.zero} data-vuoto={i === senzaZero ? '' : undefined} src={`/capodanno/${palla}.webp`} width={260} height={260} alt="" draggable={false} decoding="sync" />
        : <img key={i} className={s.cifra} src={`/capodanno/${SEGNI[c] ?? c}${colore ? `-${colore}` : grande ? '-grande' : ''}.webp`} width={Math.round(LARGA[c] * 420)} height={420} alt="" draggable={false} decoding="sync" />
      ))}
    </span>
  );
}
