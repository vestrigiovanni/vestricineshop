'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import RatingBadge from '@/components/RatingBadge';
import type { DatiPagina } from '@/services/paginaFilm';
import { Palmares } from '../Home/Dati';
import { durata, generi, premi, titoloOriginale, voto } from '../Home/metadati';
import { eta } from './dati';
import { stringi, useTratto } from './scorrimento';
import s from './Racconto.module.css';

/** Un quadro va da quando si affaccia dal basso (0) a quando è uscito in alto (1). */
const QUADRO = (top: number, h: number, vh: number): [number, number] => [top - vh, top + h];

/**
 * Il racconto, in tre quadri uno per volta: la trama, chi l'ha fatto, i dati.
 * Dietro va il trailer (Schermo.tsx): qui ci sono solo le parole.
 */
export default function Racconto({ dati, spento }: { dati: DatiPagina; spento: boolean }) {
  const { film, trama, regia, cast } = dati;
  const anni = eta(film);
  const conPremi = premi(film).length > 0;
  const righe = [
    ['Durata', durata(film.runtime)],
    ['Anno', film.release_year || ''],
    ['Genere', generi(film).join(', ')],
    ['Titolo originale', titoloOriginale(film)],
    ['Voto su TMDB', voto(film)],
  ].filter(([, v]) => v);

  const quadri: { chiave: string; dentro: (p: MotionValue<number>) => ReactNode }[] = [
    ...(trama ? [{ chiave: 'trama', dentro: (p: MotionValue<number>) => <Trama testo={trama} p={p} spento={spento} /> }] : []),
    ...(regia.length || cast.length ? [{ chiave: 'persone', dentro: (p: MotionValue<number>) => <Persone regia={regia} cast={cast} p={p} spento={spento} /> }] : []),
    {
      chiave: 'scheda',
      dentro: (p: MotionValue<number>) => (
        <Sfila p={p} spento={spento} className={s.scheda}>
          <div className={s.eta} data-limite={anni.limite ? '' : undefined}>
            <RatingBadge rating={anni.sigla} size="lg" className={s.bollino} />
            <p>{anni.frase}</p>
          </div>
          {righe.length > 0 && (
            <dl className={s.righe}>
              {righe.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
          )}
          {conPremi && <Palmares film={film} className={s.premi} />}
        </Sfila>
      ),
    },
  ];

  return (
    <section className={s.racconto} aria-label={`${film.title}: il film`}>
      {quadri.map(q => <Quadro key={q.chiave}>{q.dentro}</Quadro>)}
    </section>
  );
}

function Quadro({ children }: { children: (p: MotionValue<number>) => ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const p = useTratto(ref, QUADRO);
  return <article ref={ref} className={s.quadro}>{children(p)}</article>;
}

/** Le parole della trama si accendono una dopo l'altra, col passo di chi scorre. */
function Trama({ testo, p, spento }: { testo: string; p: MotionValue<number>; spento: boolean }) {
  const parole = testo.split(/\s+/);
  return (
    <p className={s.trama} aria-label={testo}>
      {parole.map((parola, i) => (
        <span key={i} aria-hidden>{i > 0 && ' '}<Parola p={p} da={0.24 + (i / parole.length) * 0.24} spento={spento}>{parola}</Parola></span>
      ))}
    </p>
  );
}
function Parola({ p, da, spento, children }: { p: MotionValue<number>; da: number; spento: boolean; children: string }) {
  const opacity = useTransform(p, [da, da + 0.06], [0.14, 1]);
  return <motion.span className={s.parola} style={spento ? undefined : { opacity }}>{children}</motion.span>;
}

/** Un blocco che entra dal basso, resta, e sfuma uscendo. `i` lo fa partire dopo i suoi vicini. */
function Sfila({ p, i = 0, spento, className, children }: { p: MotionValue<number>; i?: number; spento: boolean; className?: string; children: ReactNode }) {
  const da = 0.2 + i * 0.022;
  const opacity = useTransform(p, [da, da + 0.13, 0.74, 0.88], [0, 1, 1, 0]);
  const y = useTransform(p, v => { const t = 1 - stringi((v - da) / 0.2); return t * t * 90; });
  return <motion.div className={className} style={spento ? undefined : { opacity, y }}>{children}</motion.div>;
}

/** Regia e cast come nei titoli di coda: solo i nomi, il regista in grande. */
function Persone({ regia, cast, p, spento }: { regia: string[]; cast: string[]; p: MotionValue<number>; spento: boolean }) {
  return (
    <div className={s.persone}>
      {regia.length > 0 && (
        <Sfila p={p} spento={spento} className={s.voce}>
          <h2 className={s.etichetta}>Regia</h2>
          <p className={s.regista}>{regia.join(regia.length === 2 ? ' e ' : ', ')}</p>
        </Sfila>
      )}
      {cast.length > 0 && (
        <div className={s.voce}>
          <Sfila p={p} i={1} spento={spento}><h2 className={s.etichetta}>Con</h2></Sfila>
          <ul className={s.cast}>
            {cast.map((nome, i) => <li key={nome}><Sfila p={p} i={i + 1} spento={spento}>{nome}</Sfila></li>)}
          </ul>
        </div>
      )}
    </div>
  );
}
