'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useTrailer, type Spettacolo } from '@/context/TrailerContext';
import Proiezione from '../Video/Proiezione';
import styles from './VideoPlayerModal.module.css';

/** Dopo quanto, senza muovere il mouse, restano solo lo schermo e il buio (millisecondi). */
const QUIETE = 2600;
/** Quanto ci mettono le luci a riaccendersi (VideoPlayerModal.module.css). */
const LUCI = 600;

/**
 * Il trailer con l'audio, come in sala: si spengono le luci, sullo schermo c'è
 * la foto del film, e poi si accende il video. Niente lettore di YouTube
 * (Giovanni, 24 dicembre 2026). Finito il trailer si torna da soli alla pagina.
 */
export default function VideoPlayerModal() {
  const { aperto, closeTrailer } = useTrailer();
  // Rinasce a ogni film: riparte da capo, luci comprese.
  return aperto && <Sala key={aperto.chiavi.join()} spettacolo={aperto} onVia={closeTrailer} />;
}

function Sala({ spettacolo, onVia }: { spettacolo: Spettacolo; onVia: () => void }) {
  const [esce, setEsce] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const chiudi = useRef<HTMLButtonElement>(null);
  const via = useCallback(() => setEsce(true), []);

  useEffect(() => {
    if (!esce) return;
    const t = setTimeout(onVia, LUCI);
    return () => clearTimeout(t);
  }, [esce, onVia]);

  useEffect(() => {
    const prima = document.activeElement as HTMLElement | null, stile = document.documentElement.style, scorre = stile.overflow;
    chiudi.current?.focus({ preventScroll: true });
    stile.overflow = 'hidden';
    const tasto = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); via(); } };
    let t = 0;
    const sveglia = () => { setQuieto(false); clearTimeout(t); t = window.setTimeout(() => setQuieto(true), QUIETE); };
    sveglia();
    window.addEventListener('keydown', tasto, true);
    window.addEventListener('keydown', sveglia);
    window.addEventListener('pointermove', sveglia);
    window.addEventListener('pointerdown', sveglia);
    return () => {
      clearTimeout(t);
      stile.overflow = scorre;
      window.removeEventListener('keydown', tasto, true);
      window.removeEventListener('keydown', sveglia);
      window.removeEventListener('pointermove', sveglia);
      window.removeEventListener('pointerdown', sveglia);
      prima?.focus?.({ preventScroll: true });
    };
  }, [via]);

  return (
    <div className={styles.sala} data-esce={esce ? '' : undefined} data-quieto={quieto ? '' : undefined} role="dialog" aria-modal="true" aria-label={`Trailer di ${spettacolo.titolo}`}
      onClick={e => { if (e.target === e.currentTarget) via(); }}>
      <Proiezione className={styles.schermo} chiavi={spettacolo.chiavi} foto={spettacolo.foto} titolo={spettacolo.titolo} suFine={via} />
      <button ref={chiudi} type="button" className={styles.chiudi} onClick={via} aria-label="Chiudi il trailer"><X size={22} aria-hidden /></button>
    </div>
  );
}
