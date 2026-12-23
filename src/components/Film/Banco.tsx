'use client';

import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { linkFilm } from '@/utils/linkFilm';
import { giornoBreve, ora, quando, type Film, type Show } from '../Home/metadati';
import base from '../Home/Home.module.css';
import Condividi from './Condividi';
import { inBreve, postiLiberi } from './dati';
import s from './Banco.module.css';

const MOLLA = { type: 'spring', stiffness: 420, damping: 36 } as const;

/**
 * Il banco: sempre in fondo allo schermo, dice quale proiezione è scelta e la
 * prenota. È l'unico Prenota della pagina.
 */
export default function Banco({ film, scelto, now, su, avviso, spento, onPrenota }: {
  film: Film; scelto: Show | null; now: Date; su: boolean; avviso: string; spento: boolean; onPrenota: () => void;
}) {
  const posti = scelto && postiLiberi(scelto);
  return (
    <div className={s.dove} data-su={su ? '' : undefined} inert={!su}>
      <AnimatePresence initial={false}>
        {avviso && (
          <motion.p key={avviso} role="status" className={s.avviso} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }} transition={MOLLA}>{avviso}</motion.p>
        )}
      </AnimatePresence>
      <div className={s.banco}>
        {scelto && posti ? (
          <>
            <div className={s.scelta} aria-live="polite">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={scelto.id} className={s.righe} initial={spento ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={spento ? undefined : { opacity: 0, y: -14 }} transition={MOLLA}>
                  <p className={s.quando}>
                    <span className={s.intero}>{quando(scelto, now)}</span>
                    {/* Sul telefono "Martedì 29 dicembre alle 10:00" non ci sta, e a saltare era l'ora. */}
                    <span className={s.corto}>{giornoBreve(scelto.date, now)}, {ora(scelto)}</span>
                  </p>
                  <p className={s.dettagli}>{inBreve(scelto)}</p>
                </motion.div>
              </AnimatePresence>
            </div>
            <Condividi className={s.condividi} percorso={linkFilm(film, scelto.id)} titolo={`${film.title}, ${quando(scelto, now).toLowerCase()}`} etichetta="Condividi questa proiezione" />
            {posti.stato === 'esaurito'
              ? <span className={s.esaurito}>Esaurito</span>
              : <button type="button" className={`${base.prenota} ${s.prenota}`} onClick={onPrenota} aria-label={`Prenota ${film.title}, ${quando(scelto, now).toLowerCase()}`}>Prenota</button>}
          </>
        ) : (
          <>
            <p className={`${s.quando} ${s.scelta}`}>In questo momento non è in programma</p>
            <Link href="/" className={`${base.prenota} ${s.prenota}`}>I film in sala</Link>
          </>
        )}
      </div>
    </div>
  );
}
